const { Router } = require('express');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/categoryController');

const router = Router();

router.get('/', authenticate, ctrl.list);

router.post(
  '/',
  authenticate,
  requireRole('admin'),
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Kategori adı 2-80 karakter olmalı'),
  validate,
  ctrl.create
);

router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  param('id').isInt({ min: 1 }).withMessage('Geçersiz kategori id'),
  validate,
  ctrl.remove
);

module.exports = router;
