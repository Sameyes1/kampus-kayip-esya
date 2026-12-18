import { useEffect, useState } from 'react'
import { api } from '../api'

// Yalnızca yöneticiye gösterilir. Teslim alan kişiyi arayıp seçer ve teslimi kaydeder.
export default function HandoverForm({ itemId, onDone }) {
  const [q, setQ] = useState('')
  const [users, setUsers] = useState([])
  const [receiverId, setReceiverId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function search(term) {
    try {
      const res = await api(`/admin/users?q=${encodeURIComponent(term)}`)
      setUsers(res.data)
      setReceiverId('')
    } catch (err) {
      setError(err.message)
    }
  }

  // Açılışta ilk 10 kullanıcı listelenir.
  useEffect(() => {
    api('/admin/users?q=')
      .then((res) => setUsers(res.data))
      .catch((err) => setError(err.message))
  }, [])

  // Enter tuşu teslim formunu göndermesin, aramayı çalıştırsın.
  function handleSearchKey(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      search(q.trim())
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api(`/items/${itemId}/handover`, {
        method: 'POST',
        body: { receiver_id: Number(receiverId), note },
      })
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <section className="handover-form" aria-labelledby="handover-title">
      <h2 id="handover-title">Teslim kaydı oluştur</h2>
      <form onSubmit={handleSubmit}>
        <label htmlFor="user-search">Teslim alan kişiyi ara (ad veya e-posta)</label>
        <div className="toolbar-search">
          <input id="user-search" type="search" maxLength={100} value={q}
            onChange={(e) => setQ(e.target.value)} onKeyDown={handleSearchKey} />
          <button type="button" className="btn" onClick={() => search(q.trim())}>Ara</button>
        </div>

        <label htmlFor="receiver">Teslim alan</label>
        <select id="receiver" required value={receiverId} onChange={(e) => setReceiverId(e.target.value)}>
          <option value="">{users.length ? 'Seçin…' : 'Sonuç bulunamadı'}</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
          ))}
        </select>

        <label htmlFor="note">Not (isteğe bağlı)</label>
        <textarea id="note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="Örn. Öğrenci kartı gösterilerek teslim alındı." />

        {error && <p className="alert" role="alert">{error}</p>}

        <button type="submit" className="btn" disabled={busy || !receiverId}>
          {busy ? 'Kaydediliyor…' : 'Teslim edildi olarak işaretle'}
        </button>
      </form>
    </section>
  )
}
