const cron = require('node-cron');
const MedicineSchedule = require('../models/MedicineSchedule');
const MedicineLog = require('../models/MedicineLog');
const DoctorAppointment = require('../models/DoctorAppointment');
const ElderlyProfile = require('../models/ElderlyProfile');
const config = require('../config/env');
const { dispatchNotification } = require('./notificationService');
const { emitToUser } = require('../sockets');
const {
  buildTodaySlotDate,
  chooseElderChannel,
} = require('../controllers/medicineController');

function formatHHMM(date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

async function runReminderSweep(now = new Date()) {
  const currentHHMM = formatHHMM(now);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  // 1. Dispatch due medicine reminders
  const activeSchedules = await MedicineSchedule.find({
    status: 'active',
    startDate: { $lte: endOfDay },
    $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: startOfDay } }],
  });

  let remindersDispatched = 0;
  for (const schedule of activeSchedules) {
    if (!schedule.scheduleTimes.includes(currentHHMM)) continue;

    const profile = await ElderlyProfile.findById(schedule.elderlyId);
    if (!profile) continue;

    const scheduledFor = buildTodaySlotDate(currentHHMM, now);
    const existingLog = await MedicineLog.findOne({
      scheduleId: schedule._id,
      scheduledFor,
    });
    if (existingLog && existingLog.reminderSentAt) continue;

    const channel = chooseElderChannel(profile);
    const notif = await dispatchNotification({
      recipientUserId: profile.familyUserId,
      elderlyId: profile._id,
      type: 'medicine_reminder',
      channel,
      title: `Medicine Due: ${schedule.medicineName}`,
      message: `CareCircle Reminder for ${profile.name}: Time to take ${schedule.medicineName} (${schedule.dosage}).`,
      recipientPhone: profile.phone,
    });

    await MedicineLog.findOneAndUpdate(
      { scheduleId: schedule._id, scheduledFor },
      {
        $set: {
          reminderChannel: channel,
          reminderMode: notif.mode,
          reminderDeliveryStatus: notif.deliveryStatus,
          reminderSentAt: new Date(),
        },
        $setOnInsert: {
          scheduleId: schedule._id,
          elderlyId: profile._id,
          medicineName: schedule.medicineName,
          dosage: schedule.dosage,
          scheduledFor,
          consumptionStatus: 'pending',
        },
      },
      { upsert: true, new: true }
    );
    remindersDispatched += 1;
  }

  // 2. Check overdue unconfirmed medicines -> notify family member
  const missedCutoff = new Date(now.getTime() - config.missedWindowMinutes * 60 * 1000);
  const overdueLogs = await MedicineLog.find({
    consumptionStatus: 'pending',
    missedAlertSent: false,
    scheduledFor: { $lte: missedCutoff, $gte: startOfDay },
  });

  let missedAlertsSent = 0;
  for (const log of overdueLogs) {
    const profile = await ElderlyProfile.findById(log.elderlyId);
    if (!profile) continue;

    await dispatchNotification({
      recipientUserId: profile.familyUserId,
      elderlyId: profile._id,
      type: 'missed_medicine',
      channel: profile.reminderPreferences?.appPushEnabled ? 'push' : 'in_app',
      title: `Unconfirmed Medicine: ${log.medicineName}`,
      message: `${profile.name}'s ${log.medicineName} (${log.dosage}) has not been confirmed yet.`,
    });

    log.missedAlertSent = true;
    await log.save();
    emitToUser(profile.familyUserId, 'medicine:missed', {
      elderlyId: String(profile._id),
      log,
    });
    missedAlertsSent += 1;
  }

  // 3. Upcoming appointment reminders (next 24 hours)
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const dueAppointments = await DoctorAppointment.find({
    status: 'upcoming',
    reminderSent: false,
    appointmentAt: { $gte: now, $lte: in24h },
  });

  let appointmentRemindersSent = 0;
  for (const appt of dueAppointments) {
    const profile = await ElderlyProfile.findById(appt.elderlyId);
    if (!profile) continue;

    const channel = chooseElderChannel(profile);
    await dispatchNotification({
      recipientUserId: profile.familyUserId,
      elderlyId: profile._id,
      type: 'appointment_reminder',
      channel,
      title: `Upcoming Appointment: Dr. ${appt.doctorName}`,
      message: `Reminder for ${profile.name}: Appointment with Dr. ${appt.doctorName} at ${appt.clinicOrHospital} on ${appt.appointmentAt.toLocaleString()}.`,
      recipientPhone: profile.phone,
    });

    appt.reminderSent = true;
    await appt.save();
    appointmentRemindersSent += 1;
  }

  return {
    remindersDispatched,
    missedAlertsSent,
    appointmentRemindersSent,
  };
}

let cronTask = null;

function startScheduler() {
  if (cronTask) return cronTask;
  cronTask = cron.schedule(config.schedulerCron, () => {
    runReminderSweep().catch((err) => console.error('[Scheduler Error]', err.message));
  });
  return cronTask;
}

module.exports = { runReminderSweep, startScheduler };
