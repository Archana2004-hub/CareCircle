const User = require('../models/User');
const ElderlyProfile = require('../models/ElderlyProfile');
const Caregiver = require('../models/Caregiver');
const CaregiverBooking = require('../models/CaregiverBooking');
const EmergencyAlert = require('../models/EmergencyAlert');
const Complaint = require('../models/Complaint');
const MedicineLog = require('../models/MedicineLog');
const { ApiError } = require('../middleware/errorHandler');
const { dispatchNotification } = require('../services/notificationService');

async function getStats(req, res, next) {
  try {
    const [
      familyCount,
      elderlyCount,
      caregiverCount,
      pendingVerifications,
      bookingsCount,
      activeAlerts,
      openComplaints,
      takenMeds,
      missedMeds,
    ] = await Promise.all([
      User.countDocuments({ role: 'family' }),
      ElderlyProfile.countDocuments(),
      Caregiver.countDocuments(),
      Caregiver.countDocuments({ verificationStatus: 'pending' }),
      CaregiverBooking.countDocuments(),
      EmergencyAlert.countDocuments({ status: 'active' }),
      Complaint.countDocuments({ status: { $in: ['open', 'in_review'] } }),
      MedicineLog.countDocuments({ consumptionStatus: 'taken' }),
      MedicineLog.countDocuments({ consumptionStatus: 'missed' }),
    ]);

    return res.json({
      stats: {
        familyCount,
        elderlyCount,
        caregiverCount,
        pendingVerifications,
        bookingsCount,
        activeAlerts,
        openComplaints,
        takenMeds,
        missedMeds,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const filter = req.query.role ? { role: req.query.role } : {};
    const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);
    return res.json({ users });
  } catch (err) {
    next(err);
  }
}

async function toggleUserStatus(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new ApiError(404, 'User not found'));
    user.isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !user.isActive;
    await user.save();
    return res.json({ user });
  } catch (err) {
    next(err);
  }
}

async function listElderly(req, res, next) {
  try {
    const profiles = await ElderlyProfile.find()
      .populate('familyUserId', 'name email phone')
      .sort({ createdAt: -1 });
    return res.json({ profiles });
  } catch (err) {
    next(err);
  }
}

async function listCaregivers(req, res, next) {
  try {
    const filter = req.query.status ? { verificationStatus: req.query.status } : {};
    const caregivers = await Caregiver.find(filter)
      .populate('userId', 'name email phone isActive')
      .sort({ createdAt: -1 });
    return res.json({ caregivers });
  } catch (err) {
    next(err);
  }
}

async function verifyCaregiver(req, res, next) {
  try {
    const caregiver = await Caregiver.findById(req.params.id);
    if (!caregiver) return next(new ApiError(404, 'Caregiver not found'));

    const { status, rejectionReason } = req.body; // verified | rejected
    caregiver.verificationStatus = status;
    caregiver.verifiedBy = req.user._id;
    caregiver.verifiedAt = new Date();
    caregiver.rejectionReason = status === 'rejected' ? String(rejectionReason || '') : '';
    await caregiver.save();

    await dispatchNotification({
      recipientUserId: caregiver.userId,
      type: 'caregiver_verification',
      channel: 'in_app',
      title: `Caregiver Verification ${status === 'verified' ? 'Approved' : 'Rejected'}`,
      message:
        status === 'verified'
          ? 'Your CareCircle caregiver profile is verified and visible to families.'
          : `Verification rejected: ${caregiver.rejectionReason || 'Please update documents.'}`,
    });

    return res.json({ caregiver });
  } catch (err) {
    next(err);
  }
}

async function listAllBookings(req, res, next) {
  try {
    const bookings = await CaregiverBooking.find()
      .populate('elderlyId', 'name')
      .populate('familyUserId', 'name email')
      .populate({ path: 'caregiverId', populate: { path: 'userId', select: 'name email' } })
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ bookings });
  } catch (err) {
    next(err);
  }
}

async function listAllAlerts(req, res, next) {
  try {
    const alerts = await EmergencyAlert.find()
      .populate('elderlyId', 'name phone address')
      .populate('triggeredBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ alerts });
  } catch (err) {
    next(err);
  }
}

async function listComplaints(req, res, next) {
  try {
    const complaints = await Complaint.find()
      .populate('submittedBy', 'name email role')
      .sort({ createdAt: -1 });
    return res.json({ complaints });
  } catch (err) {
    next(err);
  }
}

async function updateComplaint(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return next(new ApiError(404, 'Complaint not found'));

    if (req.body.status) complaint.status = req.body.status;
    if (req.body.adminNotes !== undefined) complaint.adminNotes = String(req.body.adminNotes).trim();
    if (['resolved', 'dismissed'].includes(complaint.status)) {
      complaint.resolvedBy = req.user._id;
      complaint.resolvedAt = new Date();
    }
    await complaint.save();
    return res.json({ complaint });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStats,
  listUsers,
  toggleUserStatus,
  listElderly,
  listCaregivers,
  verifyCaregiver,
  listAllBookings,
  listAllAlerts,
  listComplaints,
  updateComplaint,
};
