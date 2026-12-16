import { Fragment, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { applyDocumentLang, getLang, subscribeLang } from './index'

/** Re-mounts its subtree when the language changes, so every `t()` call is re-evaluated. */
export default function LangBoundary({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribeLang, getLang)
  useEffect(() => applyDocumentLang(), [lang])
  return <Fragment key={lang}>{children}</Fragment>
}
