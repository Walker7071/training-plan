/**
 * Lightweight i18n. The English text *is* the key: `t('Save')`.
 * Polish lives in a dictionary (`pl.ts`); a missing entry falls back to the English text.
 *
 * - Interpolation: `t('Hello, {name}!', { name })`
 * - Plurals: forms separated by `|`, selected by `vars.count`:
 *     en: `t('{count} set|{count} sets', { count })`
 *     pl: '{count} seria|{count} serie|{count} serii'   (one | few | many)
 * - Switching the language remounts the app tree (see `LangBoundary`), so plain function calls
 *   are enough: no hooks are needed in every component.
 */
import { pl } from './pl'

export type Lang = 'en' | 'pl'
export const LANGS: Lang[] = ['en', 'pl']
const STORAGE_KEY = 'tp.lang'

function readStored(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'pl' ? 'pl' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = readStored()
const listeners = new Set<() => void>()

export const getLang = (): Lang => current
export const subscribeLang = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function setLang(lang: Lang) {
  if (lang === current) return
  current = lang
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    /* private mode – language just won't persist */
  }
  applyDocumentLang()
  listeners.forEach((fn) => fn())
}

export function applyDocumentLang() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = current
  document.title = t('Training Plan – workout planner')
}

/** BCP-47 tag for `Intl` formatting. */
export const intlLocale = (): string => (current === 'pl' ? 'pl-PL' : 'en-GB')

function pluralIndex(lang: Lang, n: number, forms: number): number {
  if (forms === 1) return 0
  if (lang === 'pl' && forms >= 3) {
    if (n === 1) return 0
    const m10 = n % 10
    const m100 = n % 100
    return m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14) ? 1 : 2
  }
  return n === 1 ? 0 : Math.min(1, forms - 1)
}

export function t(text: string, vars?: Record<string, string | number>): string {
  let s = current === 'pl' ? (pl[text] ?? text) : text
  if (vars && typeof vars.count === 'number' && s.includes('|')) {
    const forms = s.split('|')
    s = forms[pluralIndex(current, vars.count, forms.length)]
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m: string, k: string) => (k in vars ? String(vars[k]) : m))
  return s
}

/**
 * Translated labels for constants defined at module level: values are resolved on access,
 * so they follow the current language instead of the one active at import time.
 */
export function lazyLabels<K extends string>(src: Record<K, string>): Record<K, string> {
  const out = {} as Record<K, string>
  for (const k of Object.keys(src) as K[]) Object.defineProperty(out, k, { enumerable: true, get: () => t(src[k]) })
  return out
}
