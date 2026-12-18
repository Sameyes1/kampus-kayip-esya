import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import ItemCard from '../components/ItemCard'

// Kullanıcı sayfa başına kaç ilan görmek istediğini seçebilir (sunucu en fazla 50'ye izin verir).
const PAGE_SIZES = [6, 12, 24, 48]
const DEFAULT_PAGE_SIZE = 12

// Son seçilen sayfa boyutu tarayıcıda hatırlanır.
function storedPageSize() {
  try {
    const value = Number(localStorage.getItem('pageSize'))
    return PAGE_SIZES.includes(value) ? value : DEFAULT_PAGE_SIZE
  } catch {
    return DEFAULT_PAGE_SIZE
  }
}

export default function ItemList() {
  // Arama, filtre ve sayfa bilgisi adres çubuğunda tutulur:
  // geri tuşu çalışır, sayfa yenilenince filtreler kaybolmaz.
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') || ''
  const category = searchParams.get('category') || ''
  const type = searchParams.get('type') || ''
  const status = searchParams.get('status') || ''
  const page = Math.max(parseInt(searchParams.get('page'), 10) || 1, 1)
  const limitParam = Number(searchParams.get('limit'))
  const limit = PAGE_SIZES.includes(limitParam) ? limitParam : storedPageSize()

  const [categories, setCategories] = useState([])
  const [result, setResult] = useState({ key: null, data: null, error: '' })

  // Sunucuya gidecek sorgu metni (boş değerler atılır).
  const query = new URLSearchParams()
  if (q) query.set('q', q)
  if (category) query.set('category', category)
  if (type) query.set('type', type)
  if (status) query.set('status', status)
  query.set('page', page)
  query.set('limit', limit)
  const queryString = query.toString()

  useEffect(() => {
    api('/categories').then((res) => setCategories(res.data)).catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    api(`/items?${queryString}`)
      .then((data) => { if (!cancelled) setResult({ key: queryString, data, error: '' }) })
      .catch((err) => { if (!cancelled) setResult({ key: queryString, data: null, error: err.message }) })
    // Hızlı değişimlerde eski cevap yenisinin üstüne yazmasın.
    return () => { cancelled = true }
  }, [queryString])

  const loading = result.key !== queryString
  const { data, error } = result

  function updateParams(changes) {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setSearchParams(next)
  }

  // Filtre veya aramada başa dönülür; sayfa değişiminde sadece page güncellenir.
  const setFilter = (key) => (e) => updateParams({ [key]: e.target.value, page: '' })

  function handlePageSize(e) {
    const value = e.target.value
    try {
      localStorage.setItem('pageSize', value)
    } catch {
      /* depolama kapalıysa seçim yalnızca adres çubuğunda kalır */
    }
    updateParams({ limit: value, page: '' })
  }

  function handleSearch(e) {
    e.preventDefault()
    const value = new FormData(e.currentTarget).get('q').trim()
    updateParams({ q: value, page: '' })
  }

  function clearFilters() {
    setSearchParams({})
  }

  const hasFilters = q || category || type || status

  return (
    <section>
      <h1>İlanlar</h1>

      <form className="toolbar" onSubmit={handleSearch} role="search">
        <div className="toolbar-search">
          <label htmlFor="q" className="sr-only">Ara</label>
          <input id="q" name="q" type="search" placeholder="Başlık, açıklama veya konum ara…"
            defaultValue={q} key={q} maxLength={100} />
          <button type="submit" className="btn">Ara</button>
        </div>

        <div className="toolbar-filters">
          <div>
            <label htmlFor="category">Kategori</label>
            <select id="category" value={category} onChange={setFilter('category')}>
              <option value="">Hepsi</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="type">Tür</label>
            <select id="type" value={type} onChange={setFilter('type')}>
              <option value="">Hepsi</option>
              <option value="kayip">Kayıp</option>
              <option value="bulundu">Bulundu</option>
            </select>
          </div>
          <div>
            <label htmlFor="status">Durum</label>
            <select id="status" value={status} onChange={setFilter('status')}>
              <option value="">Hepsi</option>
              <option value="acik">Açık</option>
              <option value="teslim_edildi">Teslim edildi</option>
            </select>
          </div>
          <div>
            <label htmlFor="limit">Sayfa başına</label>
            <select id="limit" value={limit} onChange={handlePageSize}>
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} ilan</option>)}
            </select>
          </div>
          {hasFilters && (
            <button type="button" className="btn btn-ghost" onClick={clearFilters}>Temizle</button>
          )}
        </div>
      </form>

      {loading && <p className="status" role="status">Yükleniyor…</p>}
      {!loading && error && <p className="alert" role="alert">{error}</p>}

      {!loading && data && (
        <>
          <p className="result-count" role="status">
            {data.total === 0 ? 'Sonuç bulunamadı.' : `${data.total} ilan bulundu.`}
          </p>

          {data.data.length > 0 && (
            <ul className="item-grid">
              {data.data.map((item) => <ItemCard key={item.id} item={item} />)}
            </ul>
          )}

          {data.totalPages > 1 && (
            <nav className="pagination" aria-label="Sayfalama">
              <button type="button" className="btn btn-ghost" disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 > 1 ? String(page - 1) : '' })}>
                Önceki
              </button>
              <span>Sayfa {data.page} / {data.totalPages}</span>
              <button type="button" className="btn btn-ghost" disabled={page >= data.totalPages}
                onClick={() => updateParams({ page: String(page + 1) })}>
                Sonraki
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
