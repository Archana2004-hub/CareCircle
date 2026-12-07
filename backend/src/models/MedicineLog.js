const mongoose = require('mongoose');

const medicineLogSchema = new mongoose.Schema(
  {
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineSchedule',
      required: true,
      index: true,
    },
    elderlyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ElderlyProfile',
      required: true,
      index: true,
    },
    medicineName: {
      type: String,
      required: true,
    },
    dosage: {
      type: String,
      required: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    reminderChannel: {
      type: String,
      enum: ['sms', 'voice', 'push', 'in_app', 'mock'],
      default: 'sms',
    },
    reminderMode: {
      type: String,
      enum: ['live', 'mock'],
      default: 'mock',
    },
    reminderDeliveryStatus: {
      type: String,
      enum: ['queued', 'sent', 'failed', 'mock_logged'],
      default: 'queued',
    },
    reminderSentAt: {
      type: Date,
    },
    // Consumption MUST be confirmed separately from reminder delivery
    consumptionStatus: {
      type: String,
      enum: ['pending', 'taken', 'missed', 'skipped'],
      default: 'pending',
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    confirmedAt: {
      type: Date,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 500,
    },
    missedAlertSent: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

medicineLogSchema.index({ scheduleId: 1, scheduledFor: 1 }, { unique: true });
medicineLogSchema.index({ elderlyId: 1, scheduledFor: -1 });

module.exports = mongoose.model('MedicineLog', medicineLogSchema);
