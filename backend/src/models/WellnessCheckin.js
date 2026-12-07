const mongoose = require('mongoose');

const wellnessCheckinSchema = new mongoose.Schema(
  {
    elderlyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ElderlyProfile',
      required: true,
      index: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    submittedByRole: {
      type: String,
      enum: ['family', 'caregiver', 'admin'],
      required: true,
    },
    dateKey: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    foodIntake: {
      type: String,
      enum: ['good', 'moderate', 'poor'],
      default: 'good',
    },
    waterIntake: {
      type: String,
      enum: ['adequate', 'low'],
      default: 'adequate',
    },
    medicineTaken: {
      type: Boolean,
      default: true,
    },
    dailyActivities: {
      type: String,
      default: '',
      maxlength: 500,
    },
    generalWellness: {
      type: String,
      enum: ['great', 'stable', 'needs_attention'],
      default: 'stable',
    },
    notes: {
      type: String,
      default: '',
      maxlength: 800,
    },
  },
  { timestamps: true }
);

wellnessCheckinSchema.index({ elderlyId: 1, dateKey: -1 });

module.exports = mongoose.model('WellnessCheckin', wellnessCheckinSchema);
