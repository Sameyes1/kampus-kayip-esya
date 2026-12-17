const pool = require('../db/pool');
const { httpError } = require('../middleware/error');

// GET /api/categories → 200
async function list(req, res) {
  const { rows } = await pool.query(
    // "Diğer" her zaman listenin sonunda görünsün; kalanlar alfabetik sıralanır.
    "SELECT id, name FROM categories ORDER BY (name = 'Diğer'), name"
  );
  res.json({ data: rows });
}

// POST /api/categories (admin) → 201, aynı ad varsa 400
async function create(req, res) {
  const { name } = req.body;
  const exists = await pool.query('SELECT 1 FROM categories WHERE LOWER(name) = LOWER($1)', [name]);
  if (exists.rowCount > 0) throw httpError(400, 'Bu kategori zaten var');

  const { rows } = await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id, name', [name]);
  res.status(201).json(rows[0]);
}

// DELETE /api/categories/:id (admin) → 204, yoksa 404, ilanı olan kategori silinemez (400)
async function remove(req, res) {
  const id = Number(req.params.id);
  const used = await pool.query('SELECT 1 FROM items WHERE category_id = $1 LIMIT 1', [id]);
  if (used.rowCount > 0) throw httpError(400, 'Bu kategoriye ait ilanlar var, silinemez');

  const result = await pool.query('DELETE FROM categories WHERE id = $1', [id]);
  if (result.rowCount === 0) throw httpError(404, 'Kategori bulunamadı');
  res.status(204).end();
}

module.exports = { list, create, remove };
