const express = require('express');
const { body } = require('express-validator');
const notificationController = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/notifications', notificationController.listNotifications);
router.patch('/notifications/read-all', notificationController.markAllRead);
router.patch('/notifications/:id/read', notificationController.markRead);

router.post(
  '/complaints',
  [
    body('subject').trim().notEmpty().withMessage('Subject is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    handleValidation,
  ],
  notificationController.createComplaint
);
router.get('/complaints/my', notificationController.listMyComplaints);

module.exports = router;
