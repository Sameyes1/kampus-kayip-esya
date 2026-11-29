// Bilinmeyen adresler için 404.
function notFound(req, res) {
  res.status(404).json({ error: 'Kaynak bulunamadı' });
}

// Tüm hataların toplandığı yer. Express 5, async fonksiyonlardaki
// hataları da otomatik olarak buraya iletir.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Sunucu hatası' : err.message });
}

// Kontrolcülerde "throw httpError(404, '...')" şeklinde kullanılır.
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

module.exports = { notFound, errorHandler, httpError };
