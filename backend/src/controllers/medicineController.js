const MedicineSchedule = require('../models/MedicineSchedule');
const MedicineLog = require('../models/MedicineLog');
const { resolveAuthorizedElderly } = require('../middleware/auth');
const { ApiError } = require('../middleware/errorHandler');
const { dispatchNotification } = require('../services/notificationService');
const { emitToUser } = require('../sockets');

function buildTodaySlotDate(timeStr, baseDate = new Date()) {
  const [hh, mm] = String(timeStr).split(':').map(Number);
  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hh || 8,
    mm || 0,
    0,
    0
  );
}

function chooseElderChannel(profile) {
  if (profile.reminderPreferences?.voiceEnabled) return 'voice';
  if (profile.reminderPreferences?.smsEnabled || profile.phoneType === 'basic') return 'sms';
  return 'push';
}

async function ensureLogsForSchedule(schedule, profile, baseDate = new Date()) {
  if (schedule.status !== 'active') return [];
  const createdLogs = [];
  for (const timeStr of schedule.scheduleTimes) {
    const scheduledFor = buildTodaySlotDate(timeStr, baseDate);
    try {
      const log = await MedicineLog.findOneAndUpdate(
        { scheduleId: schedule._id, scheduledFor },
        {
          $setOnInsert: {
            scheduleId: schedule._id,
            elderlyId: schedule.elderlyId,
            medicineName: schedule.medicineName,
            dosage: schedule.dosage,
            scheduledFor,
            reminderChannel: chooseElderChannel(profile),
            reminderDeliveryStatus: 'queued',
            consumptionStatus: 'pending',
          },
        },
        { upsert: true, new: true }
      );
      createdLogs.push(log);
    } catch {
      // Ignore duplicate slot races
    }
  }
  return createdLogs;
}

async function listMedicines(req, res, next) {
  try {
    await resolveAuthorizedElderly(req.params.elderlyId, req.user);
    const schedules = await MedicineSchedule.find({ elderlyId: req.params.elderlyId }).sort({
      createdAt: -1,
    });
    return res.json({ schedules });
  } catch (err) {
    next(err);
  }
}

async function createMedicine(req, res, next) {
  try {
    const { elderlyId, medicineName, dosage, scheduleTimes, frequency, startDate, endDate, instructions } =
      req.body;
    const profile = await resolveAuthorizedElderly(elderlyId, req.user, { allowCaregiver: false });

    const schedule = await MedicineSchedule.create({
      elderlyId: profile._id,
      createdBy: req.user._id,
      medicineName: String(medicineName).trim(),
      dosage: String(dosage).trim(),
      scheduleTimes,
      frequency: frequency || 'daily',
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : undefined,
      instructions: instructions ? String(instructions).trim() : '',
    });

    await ensureLogsForSchedule(schedule, profile);

    return res.status(201).json({ schedule });
  } catch (err) {
    next(err);
  }
}

async function updateMedicine(req, res, next) {
  try {
    const schedule = await MedicineSchedule.findById(req.params.id);
    if (!schedule) return next(new ApiError(404, 'Medicine schedule not found'));

    await resolveAuthorizedElderly(schedule.elderlyId, req.user, { allowCaregiver: false });

    const allowed = [
      'medicineName',
      'dosage',
      'scheduleTimes',
      'frequency',
      'startDate',
      'endDate',
      'status',
      'instructions',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        schedule[key] = req.body[key];
      }
    }

    await schedule.save();
    return res.json({ schedule });
  } catch (err) {
    next(err);
  }
}

async function updateMedicineStatus(req, res, next) {
  try {
    const schedule = await MedicineSchedule.findById(req.params.id);
    if (!schedule) return next(new ApiError(404, 'Medicine schedule not found'));
    await resolveAuthorizedElderly(schedule.elderlyId, req.user, { allowCaregiver: false });

    schedule.status = req.body.status;
    await schedule.save();
    return res.json({ schedule });
  } catch (err) {
    next(err);
  }
}

async function deleteMedicine(req, res, next) {
  try {
    const schedule = await MedicineSchedule.findById(req.params.id);
    if (!schedule) return next(new ApiError(404, 'Medicine schedule not found'));
    await resolveAuthorizedElderly(schedule.elderlyId, req.user, { allowCaregiver: false });

    await MedicineSchedule.deleteOne({ _id: schedule._id });
    return res.json({ deletedId: String(schedule._id) });
  } catch (err) {
    next(err);
  }
}

async function getMedicineLogs(req, res, next) {
  try {
    await resolveAuthorizedElderly(req.params.elderlyId, req.user);
    const logs = await MedicineLog.find({ elderlyId: req.params.elderlyId })
      .populate('confirmedBy', 'name role')
      .sort({ scheduledFor: -1 })
      .limit(100);
    return res.json({ logs });
  } catch (err) {
    next(err);
  }
}

/**
 * Separate consumption confirmation (family or assigned caregiver).
 * Reminder delivery does NOT imply medicine consumption.
 */
async function confirmMedicineLog(req, res, next) {
  try {
    const log = await MedicineLog.findById(req.params.logId);
    if (!log) return next(new ApiError(404, 'Medicine log not found'));

    const profile = await resolveAuthorizedElderly(log.elderlyId, req.user);
    const { status, notes } = req.body;

    log.consumptionStatus = status;
    log.confirmedBy = req.user._id;
    log.confirmedAt = new Date();
    if (notes !== undefined) log.notes = String(notes).trim();

    await log.save();

    emitToUser(profile.familyUserId, 'medicine:confirmed', {
      elderlyId: String(profile._id),
      log,
      confirmedBy: { id: req.user._id, name: req.user.name, role: req.user.role },
    });

    return res.json({ log });
  } catch (err) {
    next(err);
  }
}

async function triggerMedicineReminder(req, res, next) {
  try {
    const schedule = await MedicineSchedule.findById(req.params.id);
    if (!schedule) return next(new ApiError(404, 'Medicine schedule not found'));
    const profile = await resolveAuthorizedElderly(schedule.elderlyId, req.user);

    const channel = req.body.channel || chooseElderChannel(profile);
    const message = `CareCircle Reminder for ${profile.name}: Please take ${schedule.medicineName} (${schedule.dosage}).`;

    const notification = await dispatchNotification({
      recipientUserId: profile.familyUserId,
      elderlyId: profile._id,
      type: 'medicine_reminder',
      channel,
      title: `Medicine Reminder: ${schedule.medicineName}`,
      message,
      recipientPhone: profile.phone,
    });

    const scheduledFor = buildTodaySlotDate(schedule.scheduleTimes[0] || '08:00');
    const log = await MedicineLog.findOneAndUpdate(
      { scheduleId: schedule._id, scheduledFor },
      {
        $set: {
          reminderChannel: channel,
          reminderMode: notification.mode,
          reminderDeliveryStatus: notification.deliveryStatus,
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

    return res.json({ notification, log });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listMedicines,
  createMedicine,
  updateMedicine,
  updateMedicineStatus,
  deleteMedicine,
  getMedicineLogs,
  confirmMedicineLog,
  triggerMedicineReminder,
  ensureLogsForSchedule,
  chooseElderChannel,
  buildTodaySlotDate,
};
