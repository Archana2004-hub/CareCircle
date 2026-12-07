const express = require('express');
const { body } = require('express-validator');
const medicineController = require('../controllers/medicineController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/elderly/:elderlyId', medicineController.listMedicines);
router.get('/logs/:elderlyId', medicineController.getMedicineLogs);

router.post(
  '/',
  requireRole('family', 'admin'),
  [
    body('elderlyId').notEmpty().withMessage('elderlyId is required'),
    body('medicineName').trim().notEmpty().withMessage('medicineName is required'),
    body('dosage').trim().notEmpty().withMessage('dosage is required'),
    body('scheduleTimes')
      .isArray({ min: 1 })
      .withMessage('scheduleTimes must be a non-empty array of HH:mm strings'),
    handleValidation,
  ],
  medicineController.createMedicine
);

router.patch('/:id', requireRole('family', 'admin'), medicineController.updateMedicine);
router.patch(
  '/:id/status',
  requireRole('family', 'admin'),
  [
    body('status')
      .isIn(['active', 'paused', 'completed'])
      .withMessage('status must be active, paused, or completed'),
    handleValidation,
  ],
  medicineController.updateMedicineStatus
);
router.delete('/:id', requireRole('family', 'admin'), medicineController.deleteMedicine);

router.post(
  '/logs/:logId/confirm',
  requireRole('family', 'caregiver', 'admin'),
  [
    body('status')
      .isIn(['taken', 'missed', 'skipped'])
      .withMessage('status must be taken, missed, or skipped'),
    handleValidation,
  ],
  medicineController.confirmMedicineLog
);

router.post(
  '/:id/trigger-reminder',
  requireRole('family', 'caregiver', 'admin'),
  medicineController.triggerMedicineReminder
);

module.exports = router;
