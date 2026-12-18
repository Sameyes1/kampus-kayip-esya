const pool = require('../db/pool');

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

module.exports = { listUsers };
