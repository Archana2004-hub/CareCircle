const ElderlyProfile = require('../models/ElderlyProfile');
const Caregiver = require('../models/Caregiver');
const MedicineSchedule = require('../models/MedicineSchedule');
const MedicineLog = require('../models/MedicineLog');
const DoctorAppointment = require('../models/DoctorAppointment');
const WellnessCheckin = require('../models/WellnessCheckin');
const EmergencyContact = require('../models/EmergencyContact');
const CaregiverBooking = require('../models/CaregiverBooking');
const { resolveAuthorizedElderly } = require('../middleware/auth');
const { ApiError } = require('../middleware/errorHandler');

async function listElderly(req, res, next) {
  try {
    let query = {};
    if (req.user.role === 'family') {
      query = { familyUserId: req.user._id };
    } else if (req.user.role === 'caregiver') {
      const cg = await Caregiver.findOne({ userId: req.user._id });
      query = cg ? { assignedCaregiverIds: cg._id } : { _id: null };
    }

    const profiles = await ElderlyProfile.find(query)
      .populate({
        path: 'assignedCaregiverIds',
        populate: { path: 'userId', select: 'name phone email' },
      })
      .sort({ createdAt: -1 });

    return res.json({ profiles });
  } catch (err) {
    next(err);
  }
}

async function createElderly(req, res, next) {
  try {
    const {
      name,
      age,
      dateOfBirth,
      gender,
      phone,
      phoneType,
      address,
      primaryEmergencyPhone,
      consentGiven,
      medicalNotes,
      reminderPreferences,
    } = req.body;

    if (medicalNotes && !consentGiven) {
      return next(
        new ApiError(
          400,
          'Explicit consent (consentGiven=true) is required before storing medical or care notes.'
        )
      );
    }

    const profile = await ElderlyProfile.create({
      familyUserId: req.user._id,
      name: String(name).trim(),
      age: age ? Number(age) : undefined,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      gender: gender || 'female',
      phone: String(phone).trim(),
      phoneType: phoneType || 'basic',
      address: address ? String(address).trim() : '',
      primaryEmergencyPhone: primaryEmergencyPhone ? String(primaryEmergencyPhone).trim() : '',
      consentGiven: Boolean(consentGiven),
      consentAt: consentGiven ? new Date() : undefined,
      medicalNotes: consentGiven && medicalNotes ? String(medicalNotes).trim() : '',
      reminderPreferences: {
        smsEnabled: reminderPreferences?.smsEnabled ?? true,
        voiceEnabled: reminderPreferences?.voiceEnabled ?? false,
        appPushEnabled: reminderPreferences?.appPushEnabled ?? true,
      },
    });

    return res.status(201).json({ profile });
  } catch (err) {
    next(err);
  }
}

async function getElderlyById(req, res, next) {
  try {
    const profile = await resolveAuthorizedElderly(req.params.id, req.user);
    return res.json({ profile });
  } catch (err) {
    next(err);
  }
}

async function updateElderly(req, res, next) {
  try {
    const profile = await resolveAuthorizedElderly(req.params.id, req.user, {
      allowCaregiver: false,
    });

    const updates = [
      'name',
      'age',
      'dateOfBirth',
      'gender',
      'phone',
      'phoneType',
      'address',
      'primaryEmergencyPhone',
      'reminderPreferences',
    ];

    for (const key of updates) {
      if (req.body[key] !== undefined) {
        profile[key] = req.body[key];
      }
    }

    if (req.body.consentGiven !== undefined) {
      profile.consentGiven = Boolean(req.body.consentGiven);
      if (profile.consentGiven && !profile.consentAt) {
        profile.consentAt = new Date();
      }
    }

    if (req.body.medicalNotes !== undefined) {
      if (!profile.consentGiven && req.body.medicalNotes.trim()) {
        return next(
          new ApiError(
            400,
            'Explicit consent is required before saving medical notes.'
          )
        );
      }
      profile.medicalNotes = req.body.medicalNotes;
    }

    await profile.save();
    return res.json({ profile });
  } catch (err) {
    next(err);
  }
}

async function deleteElderly(req, res, next) {
  try {
    const profile = await resolveAuthorizedElderly(req.params.id, req.user, {
      allowCaregiver: false,
    });
    await ElderlyProfile.deleteOne({ _id: profile._id });
    return res.json({ deletedId: String(profile._id) });
  } catch (err) {
    next(err);
  }
}

async function getElderlyDashboard(req, res, next) {
  try {
    const profile = await resolveAuthorizedElderly(req.params.id, req.user);
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    const [schedules, todayLogs, appointments, latestCheckin, contactsCount, bookings] =
      await Promise.all([
        MedicineSchedule.find({ elderlyId: profile._id, status: 'active' }),
        MedicineLog.find({
          elderlyId: profile._id,
          scheduledFor: { $gte: startOfDay, $lte: endOfDay },
        }).sort({ scheduledFor: 1 }),
        DoctorAppointment.find({
          elderlyId: profile._id,
          status: 'upcoming',
          appointmentAt: { $gte: startOfDay },
        })
          .sort({ appointmentAt: 1 })
          .limit(5),
        WellnessCheckin.findOne({ elderlyId: profile._id }).sort({ createdAt: -1 }),
        EmergencyContact.countDocuments({ elderlyId: profile._id }),
        CaregiverBooking.find({
          elderlyId: profile._id,
          status: { $in: ['requested', 'accepted', 'in_progress'] },
        })
          .populate({
            path: 'caregiverId',
            populate: { path: 'userId', select: 'name phone' },
          })
          .sort({ startDate: 1 }),
      ]);

    return res.json({
      profile,
      activeSchedulesCount: schedules.length,
      todayLogs,
      upcomingAppointments: appointments,
      latestCheckin,
      emergencyContactsCount: contactsCount,
      activeBookings: bookings,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listElderly,
  createElderly,
  getElderlyById,
  updateElderly,
  deleteElderly,
  getElderlyDashboard,
};
