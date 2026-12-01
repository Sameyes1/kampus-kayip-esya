const jwt = require('jsonwebtoken');

// Testlerde kullanılan sahte JWT üretici (gerçek veritabanı gerekmez).
function tokenFor(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, name: user.name || 'Test' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

const admin = { id: 1, role: 'admin' };
const ayse = { id: 2, role: 'user' };
const mehmet = { id: 3, role: 'user' };

module.exports = { tokenFor, admin, ayse, mehmet };
