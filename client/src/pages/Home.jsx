import { useAuth } from '../auth/useAuth'

// Geçici sayfa: ilan listesi bir sonraki aşamada buraya gelecek.
export default function Home() {
  const { user } = useAuth()
  return (
    <section className="card">
      <h1>Merhaba, {user.name}</h1>
      <p>İlan listesi, detay ve ekleme ekranları sonraki aşamada eklenecek.</p>
    </section>
  )
}
