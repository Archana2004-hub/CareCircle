const mongoose = require('mongoose');

const medicineScheduleSchema = new mongoose.Schema(
  {
    elderlyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ElderlyProfile',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    medicineName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    dosage: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    scheduleTimes: {
      type: [String], // HH:mm 24h format, e.g. ["08:00", "20:00"]
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one schedule time (HH:mm) is required',
      },
    },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'custom'],
      default: 'daily',
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'completed'],
      default: 'active',
    },
    instructions: {
      type: String,
      default: '',
      maxlength: 500,
    },
  },
  { timestamps: true }
);

medicineScheduleSchema.index({ elderlyId: 1, status: 1 });

module.exports = mongoose.model('MedicineSchedule', medicineScheduleSchema);
