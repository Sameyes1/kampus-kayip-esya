import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'

// /items/new  → yeni ilan,  /items/:id/edit → mevcut ilanı düzenle.
// Bu bileşen veriyi yükler; formun kendisi aşağıdaki ItemFormFields içindedir.
export default function ItemForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { user } = useAuth()
  const [categories, setCategories] = useState(null)
  const [result, setResult] = useState({ id: null, item: null, error: '' })

  useEffect(() => {
    api('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    api(`/items/${id}`)
      .then((item) => { if (!cancelled) setResult({ id, item, error: '' }) })
      .catch((err) => { if (!cancelled) setResult({ id, item: null, error: err.message }) })
    return () => { cancelled = true }
  }, [id])

  if (categories === null || (isEdit && result.id !== id)) {
    return <p className="status" role="status">Yükleniyor…</p>
  }

  if (isEdit && result.error) {
    return (
      <section className="card">
        <p className="alert" role="alert">{result.error}</p>
        <p><Link to="/">← İlanlara dön</Link></p>
      </section>
    )
  }

  // Arayüzde erken uyarı; asıl yetki kontrolü sunucuda (403) yapılır.
  if (isEdit && user.role !== 'admin' && user.id !== result.item.user_id) {
    return (
      <section className="card">
        <p className="alert" role="alert">Bu ilanı düzenleme yetkiniz yok.</p>
        <p><Link to={`/items/${id}`}>← İlana dön</Link></p>
      </section>
    )
  }

  return <ItemFormFields key={id || 'new'} categories={categories} item={result.item} />
}

function ItemFormFields({ categories, item }) {
  const navigate = useNavigate()
  const isEdit = Boolean(item)
  // Yerel saate göre bugünün tarihi (YYYY-AA-GG)
  const today = new Date().toLocaleDateString('sv-SE')

  const [form, setForm] = useState({
    category_id: item ? String(item.category_id) : '',
    type: item?.type || 'kayip',
    title: item?.title || '',
    description: item?.description || '',
    location: item?.location || '',
    event_date: item?.event_date ? item.event_date.slice(0, 10) : today,
  })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setBusy(true)
    try {
      const body = { ...form, category_id: Number(form.category_id) }
      const saved = isEdit
        ? await api(`/items/${item.id}`, { method: 'PUT', body })
        : await api('/items', { method: 'POST', body })
      navigate(`/items/${saved.id}`, { replace: true })
    } catch (err) {
      setError(err.message)
      setFieldErrors(Object.fromEntries((err.details || []).map((d) => [d.field, d.message])))
      setBusy(false)
    }
  }

  const fieldError = (name) =>
    fieldErrors[name] && <p className="field-error">{fieldErrors[name]}</p>

  return (
    <section className="card form-card">
      <h1>{isEdit ? 'İlanı düzenle' : 'Yeni ilan ver'}</h1>

      <form onSubmit={handleSubmit}>
        <fieldset className="radio-group">
          <legend>İlan türü</legend>
          <label className="radio">
            <input type="radio" name="type" value="kayip"
              checked={form.type === 'kayip'} onChange={update('type')} />
            Kaybettim
          </label>
          <label className="radio">
            <input type="radio" name="type" value="bulundu"
              checked={form.type === 'bulundu'} onChange={update('type')} />
            Buldum
          </label>
        </fieldset>
        {fieldError('type')}

        <label htmlFor="title">Başlık</label>
        <input id="title" required minLength={3} maxLength={150} value={form.title}
          onChange={update('title')} aria-invalid={Boolean(fieldErrors.title)}
          placeholder="Örn. Siyah kulaklık kutusu" />
        {fieldError('title')}

        <label htmlFor="category_id">Kategori</label>
        <select id="category_id" required value={form.category_id} onChange={update('category_id')}
          aria-invalid={Boolean(fieldErrors.category_id)}>
          <option value="">Seçin…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {fieldError('category_id')}

        <label htmlFor="location">Konum</label>
        <input id="location" required minLength={2} maxLength={150} value={form.location}
          onChange={update('location')} aria-invalid={Boolean(fieldErrors.location)}
          placeholder="Örn. Mühendislik Fakültesi kantini" />
        {fieldError('location')}

        <label htmlFor="event_date">Tarih</label>
        <input id="event_date" type="date" required max={today} value={form.event_date}
          onChange={update('event_date')} aria-invalid={Boolean(fieldErrors.event_date)} />
        {fieldError('event_date')}

        <label htmlFor="description">Açıklama</label>
        <textarea id="description" rows={5} maxLength={2000} value={form.description}
          onChange={update('description')} aria-invalid={Boolean(fieldErrors.description)}
          placeholder="Eşyanın rengi, markası, ayırt edici özellikleri…" />
        {fieldError('description')}

        {error && !Object.keys(fieldErrors).length && <p className="alert" role="alert">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Kaydediliyor…' : isEdit ? 'Değişiklikleri kaydet' : 'İlanı yayınla'}
          </button>
          <Link to={isEdit ? `/items/${item.id}` : '/'} className="btn btn-ghost">Vazgeç</Link>
        </div>
      </form>
    </section>
  )
}
