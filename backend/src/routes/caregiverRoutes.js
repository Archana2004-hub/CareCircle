const express = require('express');
const multer = require('multer');
const { body } = require('express-validator');
const caregiverController = require('../controllers/caregiverController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

router.use(authenticate);

// Directory (verified caregivers only)
router.get('/', caregiverController.listVerifiedCaregivers);

// Caregiver self-profile & verification docs
router.get('/me', requireRole('caregiver'), caregiverController.getMyCaregiverProfile);
router.put('/me', requireRole('caregiver'), caregiverController.updateMyCaregiverProfile);
router.post(
  '/me/documents',
  requireRole('caregiver'),
  upload.single('document'),
  caregiverController.submitVerificationDocument
);

// Bookings
router.get('/bookings', caregiverController.listBookings);
router.post(
  '/bookings',
  requireRole('family', 'admin'),
  [
    body('elderlyId').notEmpty().withMessage('elderlyId is required'),
    body('caregiverId').notEmpty().withMessage('caregiverId is required'),
    body('startDate').isISO8601().withMessage('Valid startDate is required'),
    body('endDate').isISO8601().withMessage('Valid endDate is required'),
    handleValidation,
  ],
  caregiverController.createBooking
);

router.patch(
  '/bookings/:id/respond',
  requireRole('caregiver'),
  [
    body('decision')
      .isIn(['accepted', 'rejected'])
      .withMessage('decision must be accepted or rejected'),
    handleValidation,
  ],
  caregiverController.respondToBooking
);

router.patch(
  '/bookings/:id/visit',
  requireRole('caregiver'),
  [
    body('status')
      .optional()
      .isIn(['in_progress', 'completed'])
      .withMessage('status must be in_progress or completed'),
    handleValidation,
  ],
  caregiverController.updateBookingVisit
);

router.post(
  '/bookings/:id/review',
  requireRole('family'),
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1–5'),
    handleValidation,
  ],
  caregiverController.reviewBooking
);

module.exports = router;
