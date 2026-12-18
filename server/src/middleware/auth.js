const jwt = require('jsonwebtoken');

// "Authorization: Bearer <token>" başlığını doğrular ve req.user'ı doldurur.
// Token yoksa veya geçersizse 401 döner.
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Giriş yapmanız gerekiyor' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Kısa ömürlü SSE akış anahtarı (purpose) normal API oturumu olarak kabul edilmez.
    if (payload.purpose) throw new Error('Geçersiz token amacı');
    req.user = { id: payload.sub, role: payload.role, name: payload.name };
    next();
  } catch {
    return res.status(401).json({ error: 'Oturum geçersiz veya süresi dolmuş' });
  }
}

// Rol bazlı yetkilendirme. Giriş yapılmış ama rol uygun değilse 403 döner.
// Kullanım: router.post('/', authenticate, requireRole('admin'), ...)
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bu işlem için yetkiniz yok' });
    }
    next();
  };
}

// SSE akışı için doğrulama. Tarayıcının EventSource nesnesi Authorization başlığı
// gönderemediği için kısa ömürlü (60 sn), yalnızca akışa özel bir anahtar adres
// satırında (?token=) taşınır. Normal oturum token'ı burada kabul edilmez.
function authenticateStream(req, res, next) {
  try {
    const payload = jwt.verify(String(req.query.token || ''), process.env.JWT_SECRET);
    if (payload.purpose !== 'sse' || payload.role !== 'admin') throw new Error('Geçersiz akış anahtarı');
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Canlı akış için geçerli bir anahtar gerekli' });
  }
}

module.exports = { authenticate, authenticateStream, requireRole };
