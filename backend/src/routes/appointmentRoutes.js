const express = require('express');
const { body } = require('express-validator');
const appointmentController = require('../controllers/appointmentController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/elderly/:elderlyId', appointmentController.listAppointments);

router.post(
  '/',
  requireRole('family', 'admin'),
  [
    body('elderlyId').notEmpty().withMessage('elderlyId is required'),
    body('doctorName').trim().notEmpty().withMessage('doctorName is required'),
    body('clinicOrHospital').trim().notEmpty().withMessage('clinicOrHospital is required'),
    body('appointmentAt').isISO8601().withMessage('Valid appointmentAt ISO date is required'),
    body('reason').trim().notEmpty().withMessage('reason is required'),
    handleValidation,
  ],
  appointmentController.createAppointment
);

router.patch('/:id', appointmentController.updateAppointment);
router.delete('/:id', requireRole('family', 'admin'), appointmentController.deleteAppointment);

module.exports = router;
