import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/useAuth'
import HandoverForm from '../components/HandoverForm'
import { formatDate, formatDateTime, STATUS_LABELS, TYPE_LABELS } from '../format'

export default function ItemDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [result, setResult] = useState({ id: null, item: null, error: '' })
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    api(`/items/${id}`)
      .then((item) => { if (!cancelled) setResult({ id, item, error: '' }) })
      .catch((err) => { if (!cancelled) setResult({ id, item: null, error: err.message }) })
    return () => { cancelled = true }
  }, [id, version])

  const loading = result.id !== id
  const { item, error } = result

  // Düzenleme ve silme yalnızca ilan sahibine ve yöneticiye gösterilir.
  // (Asıl yetki kontrolü sunucuda yapılır; bu sadece arayüzü sadeleştirir.)
  const canManage = item && (user.role === 'admin' || user.id === item.user_id)

  async function handleDelete() {
    if (!window.confirm('Bu ilan kalıcı olarak silinecek. Emin misiniz?')) return
    setBusy(true)
    setActionError('')
    try {
      await api(`/items/${id}`, { method: 'DELETE' })
      navigate('/', { replace: true })
    } catch (err) {
      setActionError(err.message)
      setBusy(false)
    }
  }

  if (loading) return <p className="status" role="status">Yükleniyor…</p>

  if (error) {
    return (
      <section className="card">
        <p className="alert" role="alert">{error}</p>
        <p><Link to="/">← İlanlara dön</Link></p>
      </section>
    )
  }

  return (
    <article className="card detail">
      <p><Link to="/">← İlanlara dön</Link></p>

      <div className="item-tags">
        <span className={`tag tag-${item.type}`}>{TYPE_LABELS[item.type]}</span>
        <span className={`tag tag-${item.status}`}>{STATUS_LABELS[item.status]}</span>
      </div>

      <h1>{item.title}</h1>

      {/* React metni otomatik kodlar (XSS koruması); açıklama düz metin olarak gösterilir. */}
      <p className="detail-description">{item.description || 'Açıklama girilmemiş.'}</p>

      <dl className="detail-meta">
        <div><dt>Kategori</dt><dd>{item.category_name}</dd></div>
        <div><dt>Konum</dt><dd>{item.location}</dd></div>
        <div><dt>Tarih</dt><dd>{formatDate(item.event_date)}</dd></div>
        <div><dt>İlan sahibi</dt><dd>{item.owner_name}</dd></div>
        <div><dt>Eklenme</dt><dd>{formatDateTime(item.created_at)}</dd></div>
      </dl>

      {item.handover && (
        <section className="handover-box" aria-label="Teslim bilgisi">
          <h2>Teslim bilgisi</h2>
          <p>
            {formatDateTime(item.handover.handed_at)} tarihinde{' '}
            <strong>{item.handover.receiver_name}</strong> adlı kullanıcıya teslim edildi.
          </p>
          {item.handover.note && <p className="hint">Not: {item.handover.note}</p>}
        </section>
      )}

      {user.role === 'admin' && item.status === 'acik' && (
        <HandoverForm itemId={id} onDone={() => setVersion((v) => v + 1)} />
      )}

      {actionError && <p className="alert" role="alert">{actionError}</p>}

      {canManage && (
        <div className="detail-actions">
          <Link to={`/items/${id}/edit`} className="btn">Düzenle</Link>
          <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={busy}>
            {busy ? 'Siliniyor…' : 'İlanı sil'}
          </button>
        </div>
      )}
    </article>
  )
}
