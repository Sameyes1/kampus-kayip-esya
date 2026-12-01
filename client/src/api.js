// Sunucuyla konuşan tek yer. Tüm istekler buradan geçer.
const TOKEN_KEY = 'token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details || []
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return null
  const data = await res.json().catch(() => null)

  if (!res.ok) {
    // Süresi dolmuş veya geçersiz token: oturumu kapat.
    if (res.status === 401 && token) {
      clearToken()
      window.dispatchEvent(new Event('auth:logout'))
    }
    throw new ApiError(res.status, data?.error || 'Bir hata oluştu', data?.details)
  }
  return data
}
