import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { api, tokens } from '../api/client'
import type { AuthResponse, Role, User } from '../api/types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  /** Pobiera ponownie dane zalogowanego użytkownika (np. po potwierdzeniu e-maila). */
  refreshUser: () => Promise<void>
  /** Podmienia sesję (np. po zmianie hasła, gdy serwer wydaje nowe tokeny). */
  adoptSession: (res: AuthResponse) => void
  logout: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

export interface RegisterData {
  email: string
  password: string
  displayName: string
  trainer: boolean
  acceptTerms: boolean
}

const USER_CACHE = 'tp.user'

/** Ostatnio znany profil – pozwala otworzyć aplikację bez sieci (PWA), zamiast wylogowywać użytkownika. */
function readCachedUser(): User | null {
  try {
    return tokens.access() ? (JSON.parse(localStorage.getItem(USER_CACHE) ?? 'null') as User | null) : null
  } catch {
    return null
  }
}
const cacheUser = (u: User | null) => (u ? localStorage.setItem(USER_CACHE, JSON.stringify(u)) : localStorage.removeItem(USER_CACHE))

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(readCachedUser)
  const [loading, setLoading] = useState<boolean>(!!tokens.access() && !readCachedUser())
  const setUser = useCallback((u: User | null) => {
    cacheUser(u)
    setUserState(u)
  }, [])
  const qc = useQueryClient()

  useEffect(() => {
    if (!tokens.access()) return
    api
      .get<User>('/auth/me')
      .then((r) => setUser(r.data))
      .catch((e) => {
        // 401/403 po nieudanym odświeżeniu = sesja nieważna; brak sieci = zostajemy na danych z cache
        if (axios.isAxiosError(e) && e.response) {
          tokens.clear()
          setUser(null)
        }
      })
      .finally(() => setLoading(false))
  }, [setUser])

  useEffect(() => {
    const onLogout = () => {
      setUser(null)
      qc.clear()
    }
    window.addEventListener('tp:logout', onLogout)
    return () => window.removeEventListener('tp:logout', onLogout)
  }, [qc, setUser])

  const finish = useCallback(
    (res: AuthResponse) => {
      qc.clear()
      tokens.set(res.accessToken, res.refreshToken)
      setUser(res.user)
    },
    [qc, setUser],
  )

  const login = useCallback(
    async (email: string, password: string) => finish((await api.post<AuthResponse>('/auth/login', { email, password })).data),
    [finish],
  )
  const register = useCallback(
    async (data: RegisterData) =>
      finish((await api.post<AuthResponse>('/auth/register', data)).data),
    [finish],
  )
  const refreshUser = useCallback(async () => {
    setUser((await api.get<User>('/auth/me')).data)
  }, [setUser])
  const adoptSession = useCallback(
    (res: AuthResponse) => {
      tokens.set(res.accessToken, res.refreshToken)
      setUser(res.user)
    },
    [setUser],
  )
  const logout = useCallback(async () => {
    const refreshToken = tokens.refresh()
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined)
    tokens.clear()
    // dane prywatne z pamięci podręcznej offline nie mogą zostać na urządzeniu po wylogowaniu
    if ('caches' in window) await caches.delete('tp-api').catch(() => undefined)
    localStorage.removeItem('tp.offline-queue')
    setUser(null)
    qc.clear()
  }, [qc, setUser])

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, register, refreshUser, adoptSession, logout, hasRole: (...roles) => !!user && roles.includes(user.role) }),
    [user, loading, login, register, refreshUser, adoptSession, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth poza AuthProvider')
  return ctx
}
