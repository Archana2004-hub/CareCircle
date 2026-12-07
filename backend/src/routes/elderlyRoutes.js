const express = require('express');
const { body } = require('express-validator');
const elderlyController = require('../controllers/elderlyController');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', elderlyController.listElderly);

router.post(
  '/',
  requireRole('family', 'admin'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Elder name is required'),
    body('phone').trim().isLength({ min: 7, max: 20 }).withMessage('Valid mobile number is required'),
    body('phoneType')
      .optional()
      .isIn(['basic', 'smartphone'])
      .withMessage('phoneType must be basic or smartphone'),
    handleValidation,
  ],
  elderlyController.createElderly
);

router.get('/:id', elderlyController.getElderlyById);
router.get('/:id/dashboard', elderlyController.getElderlyDashboard);
router.patch('/:id', requireRole('family', 'admin'), elderlyController.updateElderly);
router.delete('/:id', requireRole('family', 'admin'), elderlyController.deleteElderly);

module.exports = router;
