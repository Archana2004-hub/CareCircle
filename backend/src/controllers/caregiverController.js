const Caregiver = require('../models/Caregiver');
const CaregiverBooking = require('../models/CaregiverBooking');
const ElderlyProfile = require('../models/ElderlyProfile');
const { resolveAuthorizedElderly } = require('../middleware/auth');
const { ApiError } = require('../middleware/errorHandler');
const { dispatchNotification } = require('../services/notificationService');
const { uploadDocumentBuffer } = require('../services/cloudinaryService');
const { emitToUser } = require('../sockets');

/**
 * Only admin-verified caregivers may be shown in the bookable directory.
 */
async function listVerifiedCaregivers(req, res, next) {
  try {
    const filter = { verificationStatus: 'verified' };
    if (req.query.area) {
      filter.serviceArea = { $regex: String(req.query.area).trim(), $options: 'i' };
    }

    const caregivers = await Caregiver.find(filter)
      .populate('userId', 'name email phone')
      .sort({ averageRating: -1, experienceYears: -1 });

    return res.json({ caregivers });
  } catch (err) {
    next(err);
  }
}

async function getMyCaregiverProfile(req, res, next) {
  try {
    let caregiver = await Caregiver.findOne({ userId: req.user._id }).populate(
      'userId',
      'name email phone'
    );
    if (!caregiver) {
      caregiver = await Caregiver.create({
        userId: req.user._id,
        qualifications: 'Elder Care Specialist',
        serviceArea: 'Local Area',
      });
      caregiver = await caregiver.populate('userId', 'name email phone');
    }
    return res.json({ caregiver });
  } catch (err) {
    next(err);
  }
}

async function updateMyCaregiverProfile(req, res, next) {
  try {
    const caregiver = await Caregiver.findOne({ userId: req.user._id });
    if (!caregiver) return next(new ApiError(404, 'Caregiver profile not found'));

    const fields = [
      'qualifications',
      'experienceYears',
      'bio',
      'hourlyRate',
      'serviceArea',
      'availability',
      'isAvailable',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) caregiver[f] = req.body[f];
    }

    await caregiver.save();
    return res.json({ caregiver });
  } catch (err) {
    next(err);
  }
}

async function submitVerificationDocument(req, res, next) {
  try {
    const caregiver = await Caregiver.findOne({ userId: req.user._id });
    if (!caregiver) return next(new ApiError(404, 'Caregiver profile not found'));

    const title = String(req.body.title || 'Qualification Document').trim();
    let docEntry;

    if (req.file) {
      const uploaded = await uploadDocumentBuffer(req.file.buffer, req.file.originalname);
      docEntry = {
        title,
        url: uploaded.url,
        publicId: uploaded.publicId,
        storageMode: uploaded.storageMode,
      };
    } else if (req.body.url) {
      docEntry = {
        title,
        url: String(req.body.url).trim(),
        storageMode: 'manual_url',
      };
    } else {
      return next(new ApiError(400, 'Upload a file or provide a document URL'));
    }

    caregiver.verificationDocs.push(docEntry);
    if (caregiver.verificationStatus === 'rejected') {
      caregiver.verificationStatus = 'pending';
    }
    await caregiver.save();

    return res.status(201).json({ caregiver });
  } catch (err) {
    next(err);
  }
}

async function createBooking(req, res, next) {
  try {
    const { elderlyId, caregiverId, startDate, endDate, visitType, requestNotes } = req.body;
    const profile = await resolveAuthorizedElderly(elderlyId, req.user, { allowCaregiver: false });

    const caregiver = await Caregiver.findById(caregiverId).populate('userId', 'name');
    if (!caregiver) return next(new ApiError(404, 'Caregiver not found'));

    if (caregiver.verificationStatus !== 'verified') {
      return next(new ApiError(400, 'Only admin-verified caregivers can be booked'));
    }

    const booking = await CaregiverBooking.create({
      familyUserId: req.user._id,
      elderlyId: profile._id,
      caregiverId: caregiver._id,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      visitType: visitType || 'daily_visit',
      requestNotes: requestNotes ? String(requestNotes).trim() : '',
    });

    await dispatchNotification({
      recipientUserId: caregiver.userId._id,
      elderlyId: profile._id,
      type: 'booking_update',
      channel: 'in_app',
      title: 'New Caregiver Booking Request',
      message: `${req.user.name} requested care support for ${profile.name}.`,
    });

    emitToUser(caregiver.userId._id, 'booking:updated', booking);

    return res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
}

async function listBookings(req, res, next) {
  try {
    let query = {};
    if (req.user.role === 'family') {
      query = { familyUserId: req.user._id };
    } else if (req.user.role === 'caregiver') {
      const cg = await Caregiver.findOne({ userId: req.user._id });
      query = cg ? { caregiverId: cg._id } : { _id: null };
    }

    const bookings = await CaregiverBooking.find(query)
      .populate('elderlyId', 'name age phone address')
      .populate('familyUserId', 'name email phone')
      .populate({
        path: 'caregiverId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .sort({ createdAt: -1 });

    return res.json({ bookings });
  } catch (err) {
    next(err);
  }
}

async function respondToBooking(req, res, next) {
  try {
    const cg = await Caregiver.findOne({ userId: req.user._id });
    if (!cg) return next(new ApiError(404, 'Caregiver profile not found'));

    const booking = await CaregiverBooking.findOne({ _id: req.params.id, caregiverId: cg._id });
    if (!booking) return next(new ApiError(404, 'Booking not found'));

    const { decision, visitNotes } = req.body;
    booking.status = decision; // accepted | rejected
    if (visitNotes) booking.visitNotes = String(visitNotes).trim();
    await booking.save();

    if (decision === 'accepted') {
      await ElderlyProfile.findByIdAndUpdate(booking.elderlyId, {
        $addToSet: { assignedCaregiverIds: cg._id },
      });
    }

    await dispatchNotification({
      recipientUserId: booking.familyUserId,
      elderlyId: booking.elderlyId,
      type: 'booking_update',
      channel: 'in_app',
      title: `Booking ${decision === 'accepted' ? 'Accepted' : 'Declined'}`,
      message: `${req.user.name} ${decision} your caregiver booking request.`,
    });

    emitToUser(booking.familyUserId, 'booking:updated', booking);
    return res.json({ booking });
  } catch (err) {
    next(err);
  }
}

async function updateBookingVisit(req, res, next) {
  try {
    const cg = await Caregiver.findOne({ userId: req.user._id });
    if (!cg) return next(new ApiError(404, 'Caregiver profile not found'));

    const booking = await CaregiverBooking.findOne({ _id: req.params.id, caregiverId: cg._id });
    if (!booking) return next(new ApiError(404, 'Booking not found'));

    if (req.body.status) booking.status = req.body.status; // in_progress | completed
    if (req.body.visitNotes !== undefined) booking.visitNotes = String(req.body.visitNotes).trim();
    if (req.body.careReportSummary !== undefined) {
      booking.careReport = {
        summary: String(req.body.careReportSummary).trim(),
        submittedAt: new Date(),
      };
    }

    await booking.save();

    await dispatchNotification({
      recipientUserId: booking.familyUserId,
      elderlyId: booking.elderlyId,
      type: 'booking_update',
      channel: 'in_app',
      title: `Visit Update (${booking.status})`,
      message:
        booking.careReport?.summary ||
        `${req.user.name} updated visit status to ${booking.status}.`,
    });

    emitToUser(booking.familyUserId, 'booking:updated', booking);
    return res.json({ booking });
  } catch (err) {
    next(err);
  }
}

async function reviewBooking(req, res, next) {
  try {
    const booking = await CaregiverBooking.findOne({
      _id: req.params.id,
      familyUserId: req.user._id,
    });
    if (!booking) return next(new ApiError(404, 'Booking not found'));
    if (booking.status !== 'completed') {
      return next(new ApiError(400, 'You can only review completed visits'));
    }

    booking.rating = Number(req.body.rating);
    booking.reviewComment = req.body.reviewComment ? String(req.body.reviewComment).trim() : '';
    booking.reviewedAt = new Date();
    await booking.save();

    const rated = await CaregiverBooking.find({
      caregiverId: booking.caregiverId,
      rating: { $gte: 1 },
    });
    const avg =
      rated.reduce((sum, b) => sum + Number(b.rating || 0), 0) / Math.max(1, rated.length);

    await Caregiver.findByIdAndUpdate(booking.caregiverId, {
      averageRating: Number(avg.toFixed(2)),
      totalReviews: rated.length,
    });

    return res.json({ booking });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listVerifiedCaregivers,
  getMyCaregiverProfile,
  updateMyCaregiverProfile,
  submitVerificationDocument,
  createBooking,
  listBookings,
  respondToBooking,
  updateBookingVisit,
  reviewBooking,
};
