const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    elderlyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ElderlyProfile',
    },
    type: {
      type: String,
      enum: [
        'medicine_reminder',
        'missed_medicine',
        'appointment_reminder',
        'sos_alert',
        'booking_update',
        'caregiver_verification',
        'wellness_update',
        'system',
      ],
      default: 'system',
    },
    channel: {
      type: String,
      enum: ['in_app', 'push', 'sms', 'voice'],
      default: 'in_app',
    },
    mode: {
      type: String,
      enum: ['live', 'mock'],
      default: 'live',
    },
    title: {
      type: String,
      required: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      maxlength: 800,
    },
    recipientPhone: {
      type: String,
      default: '',
    },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed', 'mock_logged'],
      default: 'sent',
    },
    providerError: {
      type: String,
      default: '',
    },
    readAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUserId: 1, readAt: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
