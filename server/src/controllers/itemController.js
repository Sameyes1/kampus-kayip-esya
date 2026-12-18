const pool = require('../db/pool');
const events = require('../events');
const { httpError } = require('../middleware/error');

const BASE_SELECT = `
  SELECT i.id, i.type, i.title, i.description, i.location, i.event_date, i.status,
         i.created_at, i.updated_at,
         i.user_id, u.name AS owner_name,
         i.category_id, c.name AS category_name
  FROM items i
  JOIN users u ON u.id = i.user_id
  JOIN categories c ON c.id = i.category_id`;

// LIKE içindeki özel karakterleri (% _ \) etkisizleştirir.
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (ch) => '\\' + ch);
}

// GET /api/items?q=&category=&type=&status=&page=&limit=
// Arama, filtreleme ve sayfalama. Tüm değerler parametreli sorguyla gönderilir.
async function list(req, res) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const where = [];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };

  if (req.query.q) {
    const like = `%${escapeLike(String(req.query.q).trim())}%`;
    params.push(like);
    const p = `$${params.length}`;
    where.push(`(i.title ILIKE ${p} OR i.description ILIKE ${p} OR i.location ILIKE ${p})`);
  }
  if (req.query.category) add('i.category_id = ?', Number(req.query.category));
  if (req.query.type) add('i.type = ?', req.query.type);
  if (req.query.status) add('i.status = ?', req.query.status);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM items i ${whereSql}`, params);
  const total = count.rows[0].total;

  const { rows } = await pool.query(
    `${BASE_SELECT} ${whereSql}
     ORDER BY i.created_at DESC, i.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );

  res.json({ data: rows, page, limit, total, totalPages: Math.ceil(total / limit) });
}

// GET /api/items/:id → 200 / 404 (teslim edildiyse teslim bilgisi de gelir)
async function getOne(req, res) {
  const id = Number(req.params.id);
  const { rows } = await pool.query(`${BASE_SELECT} WHERE i.id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'İlan bulunamadı');

  const handover = await pool.query(
    `SELECT h.id, h.handed_at, h.note, r.name AS receiver_name
     FROM handovers h JOIN users r ON r.id = h.receiver_id
     WHERE h.item_id = $1`,
    [id]
  );
  res.json({ ...rows[0], handover: handover.rows[0] || null });
}

// POST /api/items → 201 (ilan sahibi giriş yapan kullanıcıdır)
async function create(req, res) {
  const { category_id, type, title, description = '', location, event_date } = req.body;

  const cat = await pool.query('SELECT 1 FROM categories WHERE id = $1', [category_id]);
  if (cat.rowCount === 0) throw httpError(400, 'Geçersiz kategori');

  const { rows } = await pool.query(
    `INSERT INTO items (user_id, category_id, type, title, description, location, event_date)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, CURRENT_DATE))
     RETURNING id`,
    [req.user.id, category_id, type, title, description, location, event_date || null]
  );
  const created = (await pool.query(`${BASE_SELECT} WHERE i.id = $1`, [rows[0].id])).rows[0];

  events.emit('item:created', created);
  res.status(201).json(created);
}

// Yalnızca ilan sahibi veya admin değiştirebilir/silebilir; aksi halde 403.
async function loadOwned(req) {
  const id = Number(req.params.id);
  const { rows } = await pool.query('SELECT id, user_id, title FROM items WHERE id = $1', [id]);
  if (!rows[0]) throw httpError(404, 'İlan bulunamadı');
  if (req.user.role !== 'admin' && rows[0].user_id !== req.user.id) {
    throw httpError(403, 'Bu ilan üzerinde yetkiniz yok');
  }
  return { id, title: rows[0].title };
}

// PUT /api/items/:id → 200 / 403 / 404 (durum alanı buradan değiştirilemez; teslim için /handover kullanılır)
async function update(req, res) {
  const { id } = await loadOwned(req);
  const { category_id, type, title, description = '', location, event_date } = req.body;

  const cat = await pool.query('SELECT 1 FROM categories WHERE id = $1', [category_id]);
  if (cat.rowCount === 0) throw httpError(400, 'Geçersiz kategori');

  await pool.query(
    `UPDATE items
     SET category_id = $1, type = $2, title = $3, description = $4, location = $5,
         event_date = COALESCE($6, event_date), updated_at = NOW()
     WHERE id = $7`,
    [category_id, type, title, description, location, event_date || null, id]
  );
  const updated = (await pool.query(`${BASE_SELECT} WHERE i.id = $1`, [id])).rows[0];

  events.emit('item:updated', updated);
  res.json(updated);
}

// DELETE /api/items/:id → 204 / 403 / 404
async function remove(req, res) {
  const { id, title } = await loadOwned(req);
  await pool.query('DELETE FROM items WHERE id = $1', [id]);
  events.emit('item:deleted', { id, title });
  res.status(204).end();
}

// POST /api/items/:id/handover (admin) → 201
// Eşyanın teslim kaydını oluşturur ve durumunu 'teslim_edildi' yapar (tek işlemde).
async function handover(req, res) {
  const id = Number(req.params.id);
  const { receiver_id, note = '' } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // FOR UPDATE: aynı eşyanın iki kez teslim edilmesini engeller.
    const item = await client.query('SELECT title, status FROM items WHERE id = $1 FOR UPDATE', [id]);
    if (!item.rows[0]) throw httpError(404, 'İlan bulunamadı');
    if (item.rows[0].status === 'teslim_edildi') throw httpError(400, 'Bu eşya zaten teslim edilmiş');

    const receiver = await client.query('SELECT name FROM users WHERE id = $1', [receiver_id]);
    if (receiver.rowCount === 0) throw httpError(400, 'Teslim alan kullanıcı bulunamadı');

    const { rows } = await client.query(
      `INSERT INTO handovers (item_id, receiver_id, admin_id, note)
       VALUES ($1, $2, $3, $4)
       RETURNING id, item_id, receiver_id, admin_id, handed_at, note`,
      [id, receiver_id, req.user.id, note]
    );
    await client.query(`UPDATE items SET status = 'teslim_edildi', updated_at = NOW() WHERE id = $1`, [id]);
    await client.query('COMMIT');

    // Yönetici panosu için ilan başlığı ve alıcı adı da olaya eklenir.
    events.emit('item:handover', {
      ...rows[0],
      title: item.rows[0].title,
      receiver_name: receiver.rows[0].name,
    });
    res.status(201).json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { list, getOne, create, update, remove, handover };
