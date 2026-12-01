const { Router } = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/itemController');

const router = Router();

const idParam = param('id').isInt({ min: 1 }).withMessage('Geçersiz id');

const itemBody = [
  body('category_id').isInt({ min: 1 }).withMessage('Geçerli bir kategori seçin'),
  body('type').isIn(['kayip', 'bulundu']).withMessage("Tür 'kayip' veya 'bulundu' olmalı"),
  body('title').trim().isLength({ min: 3, max: 150 }).withMessage('Başlık 3-150 karakter olmalı'),
  body('description').optional().trim().isLength({ max: 2000 }).withMessage('Açıklama en fazla 2000 karakter'),
  body('location').trim().isLength({ min: 2, max: 150 }).withMessage('Konum 2-150 karakter olmalı'),
  body('event_date').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Tarih YYYY-AA-GG biçiminde olmalı'),
];

router.use(authenticate);

router.get(
  '/',
  query('page').optional().isInt({ min: 1 }).withMessage('page 1 veya daha büyük olmalı'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit 1-50 arasında olmalı'),
  query('category').optional().isInt({ min: 1 }).withMessage('Geçersiz kategori'),
  query('type').optional().isIn(['kayip', 'bulundu']).withMessage('Geçersiz tür'),
  query('status').optional().isIn(['acik', 'teslim_edildi']).withMessage('Geçersiz durum'),
  query('q').optional().isLength({ max: 100 }).withMessage('Arama en fazla 100 karakter'),
  validate,
  ctrl.list
);

router.get('/:id', idParam, validate, ctrl.getOne);
router.post('/', itemBody, validate, ctrl.create);
router.put('/:id', idParam, itemBody, validate, ctrl.update);
router.delete('/:id', idParam, validate, ctrl.remove);

router.post(
  '/:id/handover',
  requireRole('admin'),
  idParam,
  body('receiver_id').isInt({ min: 1 }).withMessage('Teslim alan kullanıcı id gerekli'),
  body('note').optional().trim().isLength({ max: 500 }).withMessage('Not en fazla 500 karakter'),
  validate,
  ctrl.handover
);

module.exports = router;
