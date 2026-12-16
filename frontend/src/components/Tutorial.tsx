import { useState } from 'react'
import { ExternalLink, PlayCircle } from 'lucide-react'
import { tutorialFor } from '../lib/tutorial'
import { Modal, cx } from './ui'
import { t } from '../i18n'

interface Props {
  name: string
  videoUrl?: string | null
  /** compact variant (icon + short label) for plan rows */
  compact?: boolean
  className?: string
}

/**
 * The "How to perform?" button. A YouTube video plays in an in-app dialog (youtube-nocookie),
 * other addresses and the search open in a new tab.
 */
export default function TutorialLink({ name, videoUrl, compact, className }: Props) {
  const [open, setOpen] = useState(false)
  const tut = tutorialFor(name, videoUrl)
  const label = tut.direct ? t('Tutorial') : t('How to do it?')
  const cls = cx(
    'inline-flex items-center gap-1 rounded-full text-blue-700 transition-colors hover:bg-blue-500/10 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200',
    compact ? 'px-2 py-0.5 text-[11px] font-medium' : 'px-2.5 py-1 text-xs font-medium ring-1 ring-inset ring-blue-500/30',
    className,
  )
  const Icon = tut.embedId ? PlayCircle : ExternalLink

  return (
    <>
      {tut.embedId ? (
        <button type="button" className={cls} onClick={() => setOpen(true)} aria-label={t('Video tutorial: {name}', { name })}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </button>
      ) : (
        <a href={tut.url} target="_blank" rel="noopener noreferrer" className={cls} aria-label={t('{label} – {name} (new tab)', { label, name })}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </a>
      )}
      {open && tut.embedId && (
        <Modal title={name} onClose={() => setOpen(false)} wide>
          <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
            <iframe
              className="h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${tut.embedId}?rel=0&modestbranding=1`}
              title={`Tutorial: ${name}`}
              allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <a href={tut.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs text-slate-500 hover:underline">
            <ExternalLink className="h-3 w-3" /> {t('Open on YouTube')}
          </a>
        </Modal>
      )}
    </>
  )
}
