const WellnessCheckin = require('../models/WellnessCheckin');
const { resolveAuthorizedElderly } = require('../middleware/auth');
const { dispatchNotification } = require('../services/notificationService');

function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function listCheckins(req, res, next) {
  try {
    await resolveAuthorizedElderly(req.params.elderlyId, req.user);
    const checkins = await WellnessCheckin.find({ elderlyId: req.params.elderlyId })
      .populate('submittedBy', 'name role')
      .sort({ dateKey: -1, createdAt: -1 })
      .limit(60);
    return res.json({ checkins });
  } catch (err) {
    next(err);
  }
}

async function createCheckin(req, res, next) {
  try {
    const {
      elderlyId,
      dateKey,
      foodIntake,
      waterIntake,
      medicineTaken,
      dailyActivities,
      generalWellness,
      notes,
    } = req.body;

    const profile = await resolveAuthorizedElderly(elderlyId, req.user);

    const checkin = await WellnessCheckin.create({
      elderlyId: profile._id,
      submittedBy: req.user._id,
      submittedByRole: req.user.role,
      dateKey: dateKey || toDateKey(),
      foodIntake: foodIntake || 'good',
      waterIntake: waterIntake || 'adequate',
      medicineTaken: medicineTaken !== undefined ? Boolean(medicineTaken) : true,
      dailyActivities: dailyActivities ? String(dailyActivities).trim() : '',
      generalWellness: generalWellness || 'stable',
      notes: notes ? String(notes).trim() : '',
    });

    if (String(req.user._id) !== String(profile.familyUserId)) {
      await dispatchNotification({
        recipientUserId: profile.familyUserId,
        elderlyId: profile._id,
        type: 'wellness_update',
        channel: 'in_app',
        title: `Wellness Update for ${profile.name}`,
        message: `${req.user.name} submitted today's check-in (${checkin.generalWellness}).`,
      });
    }

    return res.status(201).json({ checkin });
  } catch (err) {
    next(err);
  }
}

async function getWellnessSummary(req, res, next) {
  try {
    await resolveAuthorizedElderly(req.params.elderlyId, req.user);
    const recent = await WellnessCheckin.find({ elderlyId: req.params.elderlyId })
      .sort({ createdAt: -1 })
      .limit(14);

    const total = recent.length;
    const needsAttentionCount = recent.filter((c) => c.generalWellness === 'needs_attention').length;
    const medicineConfirmedCount = recent.filter((c) => c.medicineTaken).length;

    return res.json({
      totalRecentCheckins: total,
      needsAttentionCount,
      medicineConfirmedCount,
      latest: recent[0] || null,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listCheckins, createCheckin, getWellnessSummary };
