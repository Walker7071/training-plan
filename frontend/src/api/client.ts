import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { AuthResponse } from './types'

const ACCESS = 'tp.access'
const REFRESH = 'tp.refresh'

export const tokens = {
  access: () => localStorage.getItem(ACCESS),
  refresh: () => localStorage.getItem(REFRESH),
  set: (a: string, r: string) => {
    localStorage.setItem(ACCESS, a)
    localStorage.setItem(REFRESH, r)
  },
  clear: () => {
    localStorage.removeItem(ACCESS)
    localStorage.removeItem(REFRESH)
  },
}

export const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((cfg) => {
  const t = tokens.access()
  if (t) cfg.headers.Authorization = `Bearer ${t}`
  return cfg
})

let refreshing: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const refreshToken = tokens.refresh()
  if (!refreshToken) throw new Error('no refresh token')
  // osobny klient bez interceptorów, aby uniknąć pętli
  const { data } = await axios.post<AuthResponse>('/api/auth/refresh', { refreshToken })
  tokens.set(data.accessToken, data.refreshToken)
  return data.accessToken
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    // odświeżania tokenu nie próbujemy tylko dla wywołań, które same są częścią logowania/wylogowania (reszta, w tym /auth/me, tak)
    const isCredentialCall = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password', '/auth/verify-email'].some((p) => original?.url?.startsWith(p))
    if (error.response?.status === 401 && original && !original._retry && !isCredentialCall && tokens.refresh()) {
      original._retry = true
      try {
        refreshing ??= refreshAccessToken().finally(() => (refreshing = null))
        const token = await refreshing
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      } catch (refreshError) {
        // sesja kończy się tylko wtedy, gdy serwer faktycznie odrzucił token; brak sieci nie wylogowuje
        if (axios.isAxiosError(refreshError) && refreshError.response) {
          tokens.clear()
          window.dispatchEvent(new Event('tp:logout'))
        }
      }
    }
    return Promise.reject(error)
  },
)

export interface ApiErrorBody {
  message?: string
  errors?: Record<string, string>
}

/** Czytelny komunikat błędu z odpowiedzi API. */
export function errorMessage(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const body = e.response?.data as ApiErrorBody | undefined
    if (body?.errors) {
      const first = Object.values(body.errors)[0]
      if (first) return first
    }
    if (body?.message) return body.message
    if (!e.response) return 'Brak połączenia z serwerem'
  }
  return 'Coś poszło nie tak'
}

/** Pobiera plik z API i zapisuje go w przeglądarce. */
export async function downloadFile(url: string, authenticated = true): Promise<void> {
  const client = authenticated ? api : axios.create({ baseURL: '/api' })
  const res = await client.get<Blob>(url, { responseType: 'blob' })
  const dispo = res.headers['content-disposition'] as string | undefined
  let name = 'plan-treningowy'
  const m = dispo?.match(/filename\*=UTF-8''([^;]+)/i) ?? dispo?.match(/filename="?([^";]+)"?/i)
  if (m) name = decodeURIComponent(m[1])
  const href = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(href)
}
