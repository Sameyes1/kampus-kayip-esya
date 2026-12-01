import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, clearToken, getToken, setToken } from '../api'
import { AuthContext } from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Kayıtlı token varsa kullanıcıyı doğrulayana kadar "yükleniyor" kalır.
  const [loading, setLoading] = useState(() => Boolean(getToken()))

  useEffect(() => {
    async function restore() {
      if (!getToken()) return
      try {
        const data = await api('/auth/me')
        setUser(data.user)
      } catch {
        clearToken()
      } finally {
        setLoading(false)
      }
    }
    restore()
  }, [])

  // api.js bir 401 aldığında oturumu kapatır.
  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('auth:logout', onLogout)
    return () => window.removeEventListener('auth:logout', onLogout)
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } })
    setToken(data.token)
    setUser(data.user)
  }, [])

  const register = useCallback(async (name, email, password) => {
    const data = await api('/auth/register', { method: 'POST', body: { name, email, password } })
    setToken(data.token)
    setUser(data.user)
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
