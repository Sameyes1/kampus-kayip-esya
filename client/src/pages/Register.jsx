import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export default function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setBusy(true)
    try {
      await register(form.name, form.email, form.password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      // Sunucudaki doğrulama hataları alanların altında gösterilir.
      setFieldErrors(Object.fromEntries((err.details || []).map((d) => [d.field, d.message])))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card narrow">
      <h1>Kayıt ol</h1>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="name">Ad soyad</label>
        <input id="name" autoComplete="name" required value={form.name} onChange={update('name')}
          aria-invalid={Boolean(fieldErrors.name)} />
        {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}

        <label htmlFor="email">E-posta</label>
        <input id="email" type="email" autoComplete="email" required value={form.email} onChange={update('email')}
          aria-invalid={Boolean(fieldErrors.email)} />
        {fieldErrors.email && <p className="field-error">{fieldErrors.email}</p>}

        <label htmlFor="password">Şifre (en az 8 karakter)</label>
        <input id="password" type="password" autoComplete="new-password" required value={form.password}
          onChange={update('password')} aria-invalid={Boolean(fieldErrors.password)} />
        {fieldErrors.password && <p className="field-error">{fieldErrors.password}</p>}

        {error && !Object.keys(fieldErrors).length && <p className="alert" role="alert">{error}</p>}

        <button type="submit" className="btn" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Kayıt ol'}
        </button>
      </form>
      <p className="hint">Zaten hesabın var mı? <Link to="/login">Giriş yap</Link></p>
    </section>
  )
}
