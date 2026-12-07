const mongoose = require('mongoose');

const elderlyProfileSchema = new mongoose.Schema(
  {
    familyUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedCaregiverIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Caregiver',
      },
    ],
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    age: {
      type: Number,
      min: 40,
      max: 120,
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ['female', 'male', 'other'],
      default: 'female',
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    phoneType: {
      type: String,
      enum: ['basic', 'smartphone'],
      default: 'basic',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    primaryEmergencyPhone: {
      type: String,
      trim: true,
      default: '',
    },
    consentGiven: {
      type: Boolean,
      required: true,
      default: false,
    },
    consentAt: {
      type: Date,
    },
    medicalNotes: {
      type: String,
      default: '',
      maxlength: 1500,
    },
    reminderPreferences: {
      smsEnabled: { type: Boolean, default: true },
      voiceEnabled: { type: Boolean, default: false },
      appPushEnabled: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ElderlyProfile', elderlyProfileSchema);
