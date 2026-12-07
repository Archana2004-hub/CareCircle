const express = require('express');
const { body } = require('express-validator');
const emergencyController = require('../controllers/emergencyController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/contacts/:elderlyId', emergencyController.listContacts);
router.post(
  '/contacts',
  requireRole('family', 'admin'),
  [
    body('elderlyId').notEmpty().withMessage('elderlyId is required'),
    body('name').trim().notEmpty().withMessage('Contact name is required'),
    body('relationship').trim().notEmpty().withMessage('Relationship is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    handleValidation,
  ],
  emergencyController.createContact
);
router.delete('/contacts/:id', requireRole('family', 'admin'), emergencyController.deleteContact);

router.post(
  '/sos',
  [body('elderlyId').notEmpty().withMessage('elderlyId is required'), handleValidation],
  emergencyController.triggerSos
);
router.get('/alerts', emergencyController.listAlerts);
router.patch('/alerts/:id/resolve', emergencyController.resolveAlert);

module.exports = router;
