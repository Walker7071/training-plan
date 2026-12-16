import { intlLocale } from '../i18n'

// formatters are created per call: cheap, and always match the current UI language
export const formatDate = (iso?: string) =>
  iso ? new Intl.DateTimeFormat(intlLocale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso)) : '–'
export const formatDateTime = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat(intlLocale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
    : '–'
export const formatVolume = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)
export const formatReps = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`)
export function formatDuration(startIso: string, endIso?: string) {
  if (!endIso) return '–'
  const min = Math.max(1, Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000))
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`
}
