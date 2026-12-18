const { Router } = require('express');
const { query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/adminController');

const router = Router();

// Bu dosyadaki tüm uç noktalar yalnızca yöneticiye açıktır.
router.use(authenticate, requireRole('admin'));

router.get(
  '/users',
  query('q').optional().isLength({ max: 100 }).withMessage('Arama en fazla 100 karakter'),
  validate,
  ctrl.listUsers
);

module.exports = router;
