import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'

export interface PublicConfig {
  privacyVersion: string
  requireVerifiedEmail: boolean
  pushEnabled: boolean
  vapidPublicKey?: string
  billingEnabled: boolean
  freeClientLimit: number
}

/** Publiczna konfiguracja serwera (włączone funkcje: push, płatności…). */
export function usePublicConfig() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: async () => (await api.get<PublicConfig>('/config')).data,
    staleTime: Infinity,
  })
}
