const mongoose = require('mongoose');

const doctorAppointmentSchema = new mongoose.Schema(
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
    doctorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    clinicOrHospital: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    specialty: {
      type: String,
      trim: true,
      default: 'General Physician',
    },
    appointmentAt: {
      type: Date,
      required: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    status: {
      type: String,
      enum: ['upcoming', 'completed', 'cancelled'],
      default: 'upcoming',
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 600,
    },
  },
  { timestamps: true }
);

doctorAppointmentSchema.index({ elderlyId: 1, appointmentAt: 1 });

module.exports = mongoose.model('DoctorAppointment', doctorAppointmentSchema);
