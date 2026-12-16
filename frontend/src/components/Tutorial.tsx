import { useState } from 'react'
import { ExternalLink, PlayCircle } from 'lucide-react'
import { tutorialFor } from '../lib/tutorial'
import { Modal, cx } from './ui'

interface Props {
  name: string
  videoUrl?: string | null
  /** kompaktowy wariant (ikona + krótki napis) do wierszy planu */
  compact?: boolean
  className?: string
}

/**
 * Przycisk „Jak wykonać?”. Film z YouTube odtwarza się w oknie w aplikacji (youtube-nocookie),
 * pozostałe adresy i wyszukiwanie otwierają się w nowej karcie.
 */
export default function TutorialLink({ name, videoUrl, compact, className }: Props) {
  const [open, setOpen] = useState(false)
  const t = tutorialFor(name, videoUrl)
  const label = t.direct ? 'Tutorial' : 'Jak wykonać?'
  const cls = cx(
    'inline-flex items-center gap-1 rounded-full text-blue-700 transition-colors hover:bg-blue-500/10 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200',
    compact ? 'px-2 py-0.5 text-[11px] font-medium' : 'px-2.5 py-1 text-xs font-medium ring-1 ring-inset ring-blue-500/30',
    className,
  )
  const Icon = t.embedId ? PlayCircle : ExternalLink

  return (
    <>
      {t.embedId ? (
        <button type="button" className={cls} onClick={() => setOpen(true)} aria-label={`Tutorial wideo: ${name}`}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </button>
      ) : (
        <a href={t.url} target="_blank" rel="noopener noreferrer" className={cls} aria-label={`${label} – ${name} (nowa karta)`}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </a>
      )}
      {open && t.embedId && (
        <Modal title={name} onClose={() => setOpen(false)} wide>
          <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
            <iframe
              className="h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${t.embedId}?rel=0&modestbranding=1`}
              title={`Tutorial: ${name}`}
              allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <a href={t.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs text-slate-500 hover:underline">
            <ExternalLink className="h-3 w-3" /> Otwórz w YouTube
          </a>
        </Modal>
      )}
    </>
  )
}
