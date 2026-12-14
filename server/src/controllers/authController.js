const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const { httpError } = require('../middleware/error');

const SALT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
  );
}

// İstemciye asla password_hash gönderilmez.
function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

// POST /api/auth/register  →  201
// Rol her zaman 'user' olarak atanır; istek gövdesinden rol alınmaz.
async function register(req, res) {
  const { name, email, password } = req.body;

  // ALLOWED_EMAIL_DOMAIN tanımlıysa yalnızca o alan adıyla kayıt olunabilir.
  // Boş bırakılırsa kısıtlama uygulanmaz.
  const domain = (process.env.ALLOWED_EMAIL_DOMAIN || '').trim().toLowerCase();
  if (domain && !email.toLowerCase().endsWith('@' + domain)) {
    throw httpError(400, `Yalnızca @${domain} uzantılı e-posta ile kayıt olunabilir`);
  }

  const exists = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rowCount > 0) throw httpError(400, 'Bu e-posta zaten kayıtlı');

  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'user')
     RETURNING id, name, email, role`,
    [name, email, hash]
  );
  const user = rows[0];
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

// POST /api/auth/login  →  200 veya 401
async function login(req, res) {
  const { email, password } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];

  // E-posta yok ya da şifre yanlış: aynı mesaj, hangisinin yanlış olduğu sızdırılmaz.
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw httpError(401, 'E-posta veya şifre hatalı');

  res.json({ token: signToken(user), user: publicUser(user) });
}

// GET /api/auth/me  →  giriş yapmış kullanıcının bilgisi
async function me(req, res) {
  const { rows } = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw httpError(404, 'Kullanıcı bulunamadı');
  res.json({ user: rows[0] });
}

module.exports = { register, login, me };
