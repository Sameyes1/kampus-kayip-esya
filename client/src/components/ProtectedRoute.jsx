import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

// Giriş yapılmamışsa /login'e yönlendirir. roles verilirse rol de kontrol edilir.
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p className="status" role="status">Yükleniyor…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) {
    return <p className="alert" role="alert">Bu sayfaya erişim yetkiniz yok.</p>
  }
  return <Outlet />
}
