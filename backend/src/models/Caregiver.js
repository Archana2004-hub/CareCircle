const mongoose = require('mongoose');

const verificationDocSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, default: '' },
    storageMode: { type: String, enum: ['cloudinary', 'manual_url', 'mock'], default: 'manual_url' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const caregiverSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    qualifications: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    experienceYears: {
      type: Number,
      default: 1,
      min: 0,
      max: 60,
    },
    bio: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    hourlyRate: {
      type: Number,
      default: 250,
      min: 0,
    },
    serviceArea: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    availability: {
      type: String,
      default: 'Mon–Sat, 9:00 AM – 6:00 PM',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    verificationDocs: {
      type: [verificationDocSchema],
      default: [],
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

caregiverSchema.index({ verificationStatus: 1, serviceArea: 1 });

module.exports = mongoose.model('Caregiver', caregiverSchema);
