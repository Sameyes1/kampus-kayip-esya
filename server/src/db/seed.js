// Örnek veri: kategoriler, 2 kullanıcı (admin + normal) ve birkaç ilan.
// Şifreler bcrypt ile hash'lenerek kaydedilir.
const bcrypt = require('bcrypt');
const pool = require('./pool');

async function seed() {
  const categories = ['Elektronik', 'Kimlik / Kart', 'Anahtar', 'Giyim', 'Çanta', 'Kitap / Kırtasiye', 'Diğer'];
  for (const name of categories) {
    await pool.query('INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
  }

  const users = [
    { name: 'Yönetici', email: 'admin@kampus.edu.tr', password: 'Admin123!', role: 'admin' },
    { name: 'Ayşe Öğrenci', email: 'ayse@kampus.edu.tr', password: 'Ogrenci123!', role: 'user' },
  ];
  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 10);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [u.name, u.email, hash, u.role]
    );
  }

  const { rows: [ayse] } = await pool.query("SELECT id FROM users WHERE email = 'ayse@kampus.edu.tr'");
  const cat = async (n) => (await pool.query('SELECT id FROM categories WHERE name = $1', [n])).rows[0].id;

  const { rowCount } = await pool.query('SELECT 1 FROM items LIMIT 1');
  if (rowCount === 0) {
    const items = [
      ['kayip', 'Elektronik', 'Siyah kulaklık kutusu', 'Kablosuz kulaklık, kutusu siyah.', 'Mühendislik Fakültesi kantini'],
      ['bulundu', 'Kimlik / Kart', 'Öğrenci kartı', 'Kütüphane girişinde bulundu.', 'Merkez Kütüphane'],
      ['kayip', 'Anahtar', 'Mavi anahtarlıklı anahtar', 'Üç anahtarlı bir deste.', 'B Blok 2. kat koridoru'],
    ];
    for (const [type, c, title, description, location] of items) {
      await pool.query(
        `INSERT INTO items (user_id, category_id, type, title, description, location)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [ayse.id, await cat(c), type, title, description, location]
      );
    }
  }
  console.log('Seed tamamlandı.');
}

seed()
  .then(() => pool.end())
  .catch((err) => { console.error('Seed hatası:', err.message); process.exit(1); });
