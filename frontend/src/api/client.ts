import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { getLang, t } from '../i18n'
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
  const token = tokens.access()
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  // the backend localizes messages, e-mails and exports by this header
  cfg.headers['Accept-Language'] = getLang()
  return cfg
})

let refreshing: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const refreshToken = tokens.refresh()
  if (!refreshToken) throw new Error('no refresh token')
  // a separate client without interceptors, to avoid a loop
  const { data } = await axios.post<AuthResponse>('/api/auth/refresh', { refreshToken })
  tokens.set(data.accessToken, data.refreshToken)
  return data.accessToken
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    // token refresh is skipped only for calls that are themselves part of sign-in/sign-out (the rest, including /auth/me, are retried)
    const isCredentialCall = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password', '/auth/verify-email'].some((p) => original?.url?.startsWith(p))
    if (error.response?.status === 401 && original && !original._retry && !isCredentialCall && tokens.refresh()) {
      original._retry = true
      try {
        refreshing ??= refreshAccessToken().finally(() => (refreshing = null))
        const token = await refreshing
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      } catch (refreshError) {
        // the session ends only when the server actually rejected the token; being offline does not sign out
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

/** A readable error message from an API response. */
export function errorMessage(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const body = e.response?.data as ApiErrorBody | undefined
    if (body?.errors) {
      const first = Object.values(body.errors)[0]
      if (first) return first
    }
    if (body?.message) return body.message
    if (!e.response) return t('Cannot reach the server')
  }
  return t('Something went wrong')
}

/** Downloads a file from the API and saves it in the browser. */
export async function downloadFile(url: string, authenticated = true): Promise<void> {
  const client = authenticated ? api : axios.create({ baseURL: '/api' })
  const res = await client.get<Blob>(url, { responseType: 'blob' })
  const dispo = res.headers['content-disposition'] as string | undefined
  let name = 'training-plan'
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
