import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import ThemeToggle from './ThemeToggle'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">Kampüs Kayıp Eşya</Link>
        <nav aria-label="Ana menü">
          {user ? (
            <>
              <NavLink to="/" end>İlanlar</NavLink>
              <NavLink to="/items/new">İlan ver</NavLink>
              {user.role === 'admin' && <NavLink to="/admin">Pano</NavLink>}
              <span className="who">
                {user.name}
                {user.role === 'admin' && <span className="badge">Yönetici</span>}
              </span>
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>Çıkış</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Giriş</NavLink>
              <NavLink to="/register">Kayıt ol</NavLink>
            </>
          )}
          <ThemeToggle />
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="site-footer">BMB315 Web Programlama · Dönem Ödevi</footer>
    </>
  )
}
