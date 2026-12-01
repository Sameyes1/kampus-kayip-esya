// Uygulama içi olay yayıncısı. İlan oluşturma/güncelleme/silme ve teslim
// olayları buradan yayınlanır; SSE yönetici panosu (sonraki aşama) bu olaylara abone olur.
const { EventEmitter } = require('events');

const events = new EventEmitter();
events.setMaxListeners(50);

module.exports = events;
