const Notification = require('../models/Notification');
const Complaint = require('../models/Complaint');
const { ApiError } = require('../middleware/errorHandler');

async function listNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ recipientUserId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(80);
    const unreadCount = await Notification.countDocuments({
      recipientUserId: req.user._id,
      readAt: null,
    });
    return res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientUserId: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notif) return next(new ApiError(404, 'Notification not found'));
    return res.json({ notification: notif });
  } catch (err) {
    next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipientUserId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    return res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
}

async function createComplaint(req, res, next) {
  try {
    const { subject, description, againstCaregiverId, bookingId } = req.body;
    const complaint = await Complaint.create({
      submittedBy: req.user._id,
      subject: String(subject).trim(),
      description: String(description).trim(),
      againstCaregiverId: againstCaregiverId || undefined,
      bookingId: bookingId || undefined,
    });
    return res.status(201).json({ complaint });
  } catch (err) {
    next(err);
  }
}

async function listMyComplaints(req, res, next) {
  try {
    const complaints = await Complaint.find({ submittedBy: req.user._id }).sort({
      createdAt: -1,
    });
    return res.json({ complaints });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
  createComplaint,
  listMyComplaints,
};
