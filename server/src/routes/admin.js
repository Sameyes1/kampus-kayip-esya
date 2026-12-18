const { Router } = require('express');
const { query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authenticateStream, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/adminController');

const router = Router();

// Canlı akış: kimlik doğrulaması Authorization başlığı yerine kısa ömürlü akış anahtarıyla yapılır.
// Bu yüzden aşağıdaki genel kimlik doğrulamasından ÖNCE tanımlanır.
router.get('/stream', authenticateStream, ctrl.stream);

// Bundan sonraki tüm uç noktalar yalnızca yöneticiye açıktır.
router.use(authenticate, requireRole('admin'));

router.get('/stats', ctrl.stats);
router.post('/stream-token', ctrl.streamToken);

router.get(
  '/users',
  query('q').optional().isLength({ max: 100 }).withMessage('Arama en fazla 100 karakter'),
  validate,
  ctrl.listUsers
);

module.exports = router;
