require('dotenv').config({ quiet: true });
const { Pool, types } = require('pg');

// DATE (OID 1082) sütunları JS Date yerine 'YYYY-MM-DD' metni olarak döner;
// böylece saat dilimi farkı yüzünden tarih bir gün kaymaz.
types.setTypeParser(1082, (value) => value);

// Bağlantı bilgisi .env içindeki DATABASE_URL'den okunur.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = pool;
