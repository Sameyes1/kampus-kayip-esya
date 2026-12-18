import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { TYPE_LABELS } from '../format'

const EVENT_NAMES = ['item:created', 'item:updated', 'item:deleted', 'item:handover']
const MAX_EVENTS = 20
const RETRY_MS = 3000
// Sunucu 10 sn'de bir ping gönderir; bu sürede hiçbir şey duyulmazsa bağlantı ölü sayılır.
const SILENCE_MS = 25000

const STATUS_TEXT = {
  connecting: 'Bağlanıyor…',
  live: 'Canlı',
  reconnecting: 'Bağlantı koptu, yeniden deneniyor…',
}

const CARDS = [
  ['Toplam ilan', (s) => s.items.total],
  ['Açık ilan', (s) => s.items.open],
  ['Teslim edilen', (s) => s.items.delivered],
  ['Kayıp ilanı', (s) => s.items.lost],
  ['Bulundu ilanı', (s) => s.items.found],
  ['Kullanıcı', (s) => s.users],
]

// Sunucudan gelen bir olayı okunabilir bir cümleye çevirir.
function describe(name, data) {
  switch (name) {
    case 'item:created':
      return `Yeni ${TYPE_LABELS[data.type] || ''} ilanı: ${data.title} (${data.owner_name})`
    case 'item:updated':
      return `İlan güncellendi: ${data.title}`
    case 'item:deleted':
      return `İlan silindi: ${data.title}`
    case 'item:handover':
      return `Teslim edildi: ${data.title} → ${data.receiver_name}`
    default:
      return name
  }
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [events, setEvents] = useState([])
  const [status, setStatus] = useState('connecting')
  const [error, setError] = useState('')
  const counter = useRef(0)

  useEffect(() => {
    let source = null
    let retryTimer = null
    let watchdog = null
    let stopped = false

    const loadStats = () =>
      api('/admin/stats')
        .then((data) => { if (!stopped) { setStats(data); setError('') } })
        .catch((err) => { if (!stopped) setError(err.message) })

    function addEvent(name, data) {
      counter.current += 1
      const entry = {
        id: counter.current,
        time: new Date().toLocaleTimeString('tr-TR'),
        text: describe(name, data),
      }
      setEvents((prev) => [entry, ...prev].slice(0, MAX_EVENTS))
    }

    function scheduleRetry() {
      clearTimeout(watchdog)
      setStatus('reconnecting')
      if (!stopped) retryTimer = setTimeout(connect, RETRY_MS)
    }

    // EventSource başlık gönderemediği için önce kısa ömürlü (60 sn) bir akış anahtarı alınır.
    // Bağlantı kopunca eski anahtarın süresi dolmuş olabileceğinden her seferinde yenisi alınır.
    async function connect() {
      try {
        const { token } = await api('/admin/stream-token', { method: 'POST' })
        if (stopped) return

        source = new EventSource(`/api/admin/stream?token=${encodeURIComponent(token)}`)

        // Bekçi: her mesajda (ping dahil) sıfırlanır; süre dolarsa bağlantı kopmuş sayılır.
        // Bu, aradaki proxy bağlantı kopmasını tarayıcıya iletmediğinde de çalışır.
        const current = source
        const armWatchdog = () => {
          clearTimeout(watchdog)
          watchdog = setTimeout(() => { current.close(); scheduleRetry() }, SILENCE_MS)
        }
        armWatchdog()
        source.addEventListener('ping', armWatchdog)

        source.addEventListener('hello', () => {
          armWatchdog()
          setStatus('live')
          loadStats() // bağlantı kurulur kurulmaz (veya yeniden kurulunca) sayaçları tazele
        })
        for (const name of EVENT_NAMES) {
          source.addEventListener(name, (e) => {
            armWatchdog()
            addEvent(name, JSON.parse(e.data))
            loadStats() // olay gelince sayaçları sunucudan yeniden oku
          })
        }
        source.onerror = () => {
          // Tarayıcının otomatik yeniden denemesi eski anahtarı kullanırdı; onun yerine kendimiz yenilenmişle bağlanırız.
          current.close()
          scheduleRetry()
        }
      } catch {
        scheduleRetry()
      }
    }

    loadStats()
    connect()

    // Sayfadan çıkılınca bağlantı ve zamanlayıcı temizlenir.
    return () => {
      stopped = true
      clearTimeout(retryTimer)
      clearTimeout(watchdog)
      if (source) source.close()
    }
  }, [])

  return (
    <section>
      <div className="dash-header">
        <h1>Yönetici panosu</h1>
        <span className={`live-badge live-${status}`} role="status">
          <span className="live-dot" aria-hidden="true" /> {STATUS_TEXT[status]}
        </span>
      </div>

      {error && <p className="alert" role="alert">{error}</p>}

      <ul className="stat-grid" aria-label="Genel sayaçlar">
        {CARDS.map(([label, pick]) => (
          <li key={label} className="stat-card">
            <span className="stat-value">{stats ? pick(stats) : '–'}</span>
            <span className="stat-label">{label}</span>
          </li>
        ))}
      </ul>

      <section className="card feed" aria-labelledby="feed-title">
        <h2 id="feed-title">Canlı olaylar</h2>
        {events.length === 0 ? (
          <p className="hint">Henüz olay yok. Bir ilan eklendiğinde, değiştirildiğinde, silindiğinde veya teslim edildiğinde burada anında görünür.</p>
        ) : (
          <ul className="feed-list" role="log" aria-live="polite">
            {events.map((ev) => (
              <li key={ev.id}><time>{ev.time}</time> {ev.text}</li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}
