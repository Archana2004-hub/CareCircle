const EmergencyContact = require('../models/EmergencyContact');
const EmergencyAlert = require('../models/EmergencyAlert');
const ElderlyProfile = require('../models/ElderlyProfile');
const Caregiver = require('../models/Caregiver');
const { resolveAuthorizedElderly } = require('../middleware/auth');
const { ApiError } = require('../middleware/errorHandler');
const { sendSms } = require('../services/smsVoiceService');
const { dispatchNotification } = require('../services/notificationService');
const { emitToAdmins, emitToUser } = require('../sockets');

async function listContacts(req, res, next) {
  try {
    await resolveAuthorizedElderly(req.params.elderlyId, req.user);
    const contacts = await EmergencyContact.find({ elderlyId: req.params.elderlyId }).sort({
      priorityOrder: 1,
    });
    return res.json({ contacts });
  } catch (err) {
    next(err);
  }
}

async function createContact(req, res, next) {
  try {
    const { elderlyId, name, relationship, phone, priorityOrder, notifyViaSms, notifyViaPush } =
      req.body;
    const profile = await resolveAuthorizedElderly(elderlyId, req.user, { allowCaregiver: false });

    const contact = await EmergencyContact.create({
      elderlyId: profile._id,
      familyUserId: req.user._id,
      name: String(name).trim(),
      relationship: String(relationship).trim(),
      phone: String(phone).trim(),
      priorityOrder: Number(priorityOrder) || 1,
      notifyViaSms: notifyViaSms !== undefined ? Boolean(notifyViaSms) : true,
      notifyViaPush: notifyViaPush !== undefined ? Boolean(notifyViaPush) : true,
    });

    return res.status(201).json({ contact });
  } catch (err) {
    next(err);
  }
}

async function deleteContact(req, res, next) {
  try {
    const contact = await EmergencyContact.findById(req.params.id);
    if (!contact) return next(new ApiError(404, 'Emergency contact not found'));
    await resolveAuthorizedElderly(contact.elderlyId, req.user, { allowCaregiver: false });
    await EmergencyContact.deleteOne({ _id: contact._id });
    return res.json({ deletedId: String(contact._id) });
  } catch (err) {
    next(err);
  }
}

async function triggerSos(req, res, next) {
  try {
    const { elderlyId, triggerMethod, message, location } = req.body;
    const profile = await resolveAuthorizedElderly(elderlyId, req.user);

    const contacts = await EmergencyContact.find({ elderlyId: profile._id }).sort({
      priorityOrder: 1,
    });

    const hasCoords =
      location &&
      location.permissionGranted === true &&
      typeof location.latitude === 'number' &&
      typeof location.longitude === 'number';

    const locText = hasCoords
      ? ` Location: https://maps.google.com/?q=${location.latitude},${location.longitude}`
      : ' (Location not shared)';

    const alertMsg =
      message ||
      `SOS Alert for ${profile.name}: Urgent family assistance requested via CareCircle.${locText}`;

    const notifiedContacts = [];
    for (const c of contacts) {
      if (c.notifyViaSms) {
        const smsRes = await sendSms({ to: c.phone, message: alertMsg });
        notifiedContacts.push({
          name: c.name,
          phone: c.phone,
          channel: 'sms',
          mode: smsRes.mode,
          deliveryStatus: smsRes.deliveryStatus,
        });
      }
    }

    const alert = await EmergencyAlert.create({
      elderlyId: profile._id,
      triggeredBy: req.user._id,
      triggerMethod: triggerMethod || 'sos_button',
      message: alertMsg,
      location: hasCoords
        ? {
            permissionGranted: true,
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy: location.accuracy,
          }
        : { permissionGranted: false },
      notifiedContacts,
    });

    await dispatchNotification({
      recipientUserId: profile.familyUserId,
      elderlyId: profile._id,
      type: 'sos_alert',
      channel: 'push',
      title: `SOS Alert: ${profile.name}`,
      message: alertMsg,
    });

    emitToUser(profile.familyUserId, 'sos:triggered', alert);
    emitToAdmins('sos:triggered', alert);

    return res.status(201).json({
      alert,
      disclaimer:
        'CareCircle notifies registered contacts and does not replace local emergency services.',
    });
  } catch (err) {
    next(err);
  }
}

async function listAlerts(req, res, next) {
  try {
    let query = {};
    if (req.user.role === 'family') {
      const profiles = await ElderlyProfile.find({ familyUserId: req.user._id }).select('_id');
      query = { elderlyId: { $in: profiles.map((p) => p._id) } };
    } else if (req.user.role === 'caregiver') {
      const cg = await Caregiver.findOne({ userId: req.user._id });
      const profiles = cg
        ? await ElderlyProfile.find({ assignedCaregiverIds: cg._id }).select('_id')
        : [];
      query = { elderlyId: { $in: profiles.map((p) => p._id) } };
    }

    const alerts = await EmergencyAlert.find(query)
      .populate('elderlyId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ alerts });
  } catch (err) {
    next(err);
  }
}

async function resolveAlert(req, res, next) {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return next(new ApiError(404, 'Emergency alert not found'));
    await resolveAuthorizedElderly(alert.elderlyId, req.user);

    alert.status = req.body.status === 'acknowledged' ? 'acknowledged' : 'resolved';
    if (alert.status === 'resolved') {
      alert.resolvedBy = req.user._id;
      alert.resolvedAt = new Date();
    }
    await alert.save();
    return res.json({ alert });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listContacts,
  createContact,
  deleteContact,
  triggerSos,
  listAlerts,
  resolveAlert,
};
