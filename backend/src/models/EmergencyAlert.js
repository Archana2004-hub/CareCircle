const mongoose = require('mongoose');

const emergencyAlertSchema = new mongoose.Schema(
  {
    elderlyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ElderlyProfile',
      required: true,
      index: true,
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    triggerMethod: {
      type: String,
      enum: ['sos_button', 'missed_checkin', 'direct_call_fallback'],
      default: 'sos_button',
    },
    message: {
      type: String,
      default: 'Emergency assistance requested via CareCircle SOS.',
      maxlength: 500,
    },
    location: {
      permissionGranted: { type: Boolean, default: false },
      latitude: { type: Number },
      longitude: { type: Number },
      accuracy: { type: Number },
    },
    notifiedContacts: [
      {
        name: String,
        phone: String,
        channel: String,
        mode: String,
        deliveryStatus: String,
      },
    ],
    status: {
      type: String,
      enum: ['active', 'acknowledged', 'resolved'],
      default: 'active',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resolvedAt: {
      type: Date,
    },
    disclaimerNote: {
      type: String,
      default: 'CareCircle coordinates alerts with registered contacts and does not replace emergency services.',
    },
  },
  { timestamps: true }
);

emergencyAlertSchema.index({ elderlyId: 1, createdAt: -1 });

module.exports = mongoose.model('EmergencyAlert', emergencyAlertSchema);
