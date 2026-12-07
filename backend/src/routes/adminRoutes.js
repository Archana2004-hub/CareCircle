const express = require('express');
const { body } = require('express-validator');
const adminController = require('../controllers/adminController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

router.get('/stats', adminController.getStats);
router.get('/users', adminController.listUsers);
router.patch('/users/:id/status', adminController.toggleUserStatus);
router.get('/elderly', adminController.listElderly);
router.get('/caregivers', adminController.listCaregivers);
router.patch(
  '/caregivers/:id/verify',
  [
    body('status')
      .isIn(['verified', 'rejected'])
      .withMessage('status must be verified or rejected'),
    handleValidation,
  ],
  adminController.verifyCaregiver
);
router.get('/bookings', adminController.listAllBookings);
router.get('/alerts', adminController.listAllAlerts);
router.get('/complaints', adminController.listComplaints);
router.patch('/complaints/:id', adminController.updateComplaint);

module.exports = router;
