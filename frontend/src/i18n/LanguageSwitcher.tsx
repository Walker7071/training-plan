import { useSyncExternalStore } from 'react'
import { api, tokens } from '../api/client'
import { getLang, setLang, subscribeLang, t, type Lang } from './index'

/** Compact EN | PL toggle. For signed-in users the choice is also stored server-side (used for e-mails). */
export default function LanguageSwitcher({ className = '' }: { className?: string }) {
  const lang = useSyncExternalStore(subscribeLang, getLang)

  const choose = (next: Lang) => {
    if (next === lang) return
    setLang(next)
    if (tokens.access()) void api.put('/account/locale', { locale: next }).catch(() => undefined)
  }

  return (
    <div role="group" aria-label={t('Language')} className={`inline-flex rounded-lg border border-slate-300 p-0.5 dark:border-white/10 text-xs font-semibold ${className}`}>
      {(['en', 'pl'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          aria-pressed={lang === l}
          lang={l}
          title={l === 'en' ? 'English' : 'Polski'}
          className={`rounded-md px-2 py-1 uppercase transition-colors ${lang === l ? 'bg-slate-900 text-slate-50 dark:bg-blue-400 dark:text-slate-950' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
