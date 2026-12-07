const express = require('express');
const { body } = require('express-validator');
const wellnessController = require('../controllers/wellnessController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/elderly/:elderlyId', wellnessController.listCheckins);
router.get('/summary/:elderlyId', wellnessController.getWellnessSummary);

router.post(
  '/',
  requireRole('family', 'caregiver', 'admin'),
  [
    body('elderlyId').notEmpty().withMessage('elderlyId is required'),
    body('generalWellness')
      .optional()
      .isIn(['great', 'stable', 'needs_attention'])
      .withMessage('generalWellness must be great, stable, or needs_attention'),
    handleValidation,
  ],
  wellnessController.createCheckin
);

module.exports = router;
