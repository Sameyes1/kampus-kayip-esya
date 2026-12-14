// 'YYYY-AA-GG' metnini 'GG.AA.YYYY' biçimine çevirir (saat dilimi dönüşümü yapmaz).
export function formatDate(value) {
  if (!value) return ''
  const [y, m, d] = String(value).slice(0, 10).split('-')
  return `${d}.${m}.${y}`
}

export const TYPE_LABELS = { kayip: 'Kayıp', bulundu: 'Bulundu' }
export const STATUS_LABELS = { acik: 'Açık', teslim_edildi: 'Teslim edildi' }

// ISO zaman damgasını yerel saate göre 'GG.AA.YYYY' olarak gösterir.
export function formatDateTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('tr-TR')
}
