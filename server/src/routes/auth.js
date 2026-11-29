const { Router } = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/authController');

const router = Router();

router.post(
  '/register',
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Ad 2-100 karakter olmalı'),
  body('email').trim().isEmail().withMessage('Geçerli bir e-posta girin').normalizeEmail(),
  body('password').isLength({ min: 8, max: 72 }).withMessage('Şifre 8-72 karakter olmalı'),
  validate,
  ctrl.register
);

router.post(
  '/login',
  body('email').trim().isEmail().withMessage('Geçerli bir e-posta girin').normalizeEmail(),
  body('password').notEmpty().withMessage('Şifre gerekli'),
  validate,
  ctrl.login
);

router.get('/me', authenticate, ctrl.me);

module.exports = router;
