const mongoose = require('mongoose');

const caregiverBookingSchema = new mongoose.Schema(
  {
    familyUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    elderlyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ElderlyProfile',
      required: true,
      index: true,
    },
    caregiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Caregiver',
      required: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    visitType: {
      type: String,
      enum: ['daily_visit', 'full_day', 'weekly_support', 'appointment_escort'],
      default: 'daily_visit',
    },
    requestNotes: {
      type: String,
      default: '',
      maxlength: 600,
    },
    status: {
      type: String,
      enum: ['requested', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'],
      default: 'requested',
    },
    visitNotes: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    careReport: {
      summary: { type: String, default: '' },
      submittedAt: { type: Date },
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    reviewComment: {
      type: String,
      default: '',
      maxlength: 500,
    },
    reviewedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CaregiverBooking', caregiverBookingSchema);
