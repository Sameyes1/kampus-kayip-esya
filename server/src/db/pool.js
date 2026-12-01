require('dotenv').config({ quiet: true });
const { Pool } = require('pg');

// Bağlantı bilgisi .env içindeki DATABASE_URL'den okunur.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = pool;
