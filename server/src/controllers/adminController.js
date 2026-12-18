const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const events = require('../events');

// LIKE içindeki özel karakterleri (% _ \) etkisizleştirir.
const escapeLike = (text) => text.replace(/[\\%_]/g, (ch) => '\\' + ch);

// GET /api/admin/users?q=  (admin)
// Teslim formunda "teslim alan kişi"yi bulmak için ad veya e-postaya göre arar.
// password_hash asla dönmez; en fazla 10 kayıt gelir.
async function listUsers(req, res) {
  const q = String(req.query.q || '').trim();
  const params = [];
  let where = '';
  if (q) {
    params.push(`%${escapeLike(q)}%`);
    where = 'WHERE name ILIKE $1 OR email ILIKE $1';
  }
  const { rows } = await pool.query(
    `SELECT id, name, email, role FROM users ${where} ORDER BY name LIMIT 10`,
    params
  );
  res.json({ data: rows });
}

// GET /api/admin/stats (admin) → pano sayaçları
async function stats(req, res) {
  const [items, users] = await Promise.all([
    pool.query(`
      SELECT COUNT(*)::int                                          AS total,
             COUNT(*) FILTER (WHERE status = 'acik')::int           AS open,
             COUNT(*) FILTER (WHERE status = 'teslim_edildi')::int  AS delivered,
             COUNT(*) FILTER (WHERE type = 'kayip')::int            AS lost,
             COUNT(*) FILTER (WHERE type = 'bulundu')::int          AS found
      FROM items`),
    pool.query('SELECT COUNT(*)::int AS total FROM users'),
  ]);
  res.json({ items: items.rows[0], users: users.rows[0].total });
}

// POST /api/admin/stream-token (admin) → 60 saniye geçerli, yalnızca SSE'ye özel anahtar
function streamToken(req, res) {
  const token = jwt.sign({ sub: req.user.id, role: 'admin', purpose: 'sse' }, process.env.JWT_SECRET, {
    expiresIn: '60s',
  });
  res.json({ token, expiresIn: 60 });
}

// GET /api/admin/stream?token=...  →  Server-Sent Events akışı
// Uygulama olayları (events.js) bağlı tüm yönetici panolarına anında iletilir.
const STREAM_EVENTS = ['item:created', 'item:updated', 'item:deleted', 'item:handover'];

function stream(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();

  // Bağlantı koparsa tarayıcı 3 saniye sonra yeniden dener.
  res.write('retry: 3000\n\n');

  const send = (name, data) => res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
  const listeners = STREAM_EVENTS.map((name) => {
    const fn = (payload) => send(name, payload);
    events.on(name, fn);
    return [name, fn];
  });

  // Her 10 saniyede bir "ping" olayı gönderilir. İstemci bunu görmezse bağlantıyı ölü sayıp yeniler.
  // (Yorum satırı olarak gönderilen ": ping" tarayıcıda JavaScript'e iletilmediği için yeterli olmuyordu.)
  const heartbeat = setInterval(() => send('ping', {}), 10000);
  heartbeat.unref();

  // Bağlantı koptuğunda abonelikler temizlenir (bellek sızıntısı olmaz).
  res.on('close', () => {
    clearInterval(heartbeat);
    for (const [name, fn] of listeners) events.off(name, fn);
  });

  send('hello', { connected: true });
}

module.exports = { listUsers, stats, streamToken, stream };
