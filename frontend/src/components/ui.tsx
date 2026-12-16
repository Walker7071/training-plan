import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, forwardRef } from 'react'
import { AlertCircle, Inbox, X } from 'lucide-react'
import { t } from '../i18n'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const variants: Record<Variant, string> = {
  primary:
    'bg-slate-900 text-slate-50 hover:bg-slate-800 disabled:bg-slate-400 ' +
    'dark:bg-gradient-to-b dark:from-blue-300 dark:to-blue-500 dark:text-slate-950 dark:shadow-gold dark:hover:brightness-110 dark:disabled:from-slate-700 dark:disabled:to-slate-700 dark:disabled:text-slate-400 dark:disabled:shadow-none',
  secondary:
    'border border-slate-300 bg-white/70 text-slate-800 hover:border-slate-400 hover:bg-white ' +
    'dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-white/20 dark:hover:bg-white/[0.08]',
  danger:
    'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300 dark:bg-red-500/90 dark:hover:bg-red-500',
  ghost: 'text-slate-600 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/[0.07]',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
}
export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonProps) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-all duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 dark:focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm',
        variants[variant],
        className,
      )}
    />
  )
}

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white/80 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors ' +
  'hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 ' +
  'dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder-slate-500 dark:hover:border-white/20 dark:focus:border-blue-400/70 dark:focus:ring-blue-400/15 ' +
  '[&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} {...p} className={cx(inputCls, className)} />
})
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...p },
  ref,
) {
  return <textarea ref={ref} rows={3} {...p} className={cx(inputCls, className)} />
})
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...p }, ref) {
  return <select ref={ref} {...p} className={cx(inputCls, 'pr-8', className)} />
})

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium tracking-wide text-slate-600 dark:text-slate-400">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span>}
    </label>
  )
}

export function Card({ className, children, interactive }: { className?: string; children: ReactNode; interactive?: boolean }) {
  return (
    <div
      className={cx(
        'rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_30px_-20px_rgb(40_30_10/0.25)] backdrop-blur-sm',
        'dark:border-white/[0.07] dark:bg-transparent dark:bg-gradient-to-b dark:from-white/[0.045] dark:to-white/[0.015] dark:shadow-card',
        interactive && 'transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/50 hover:shadow-[0_18px_40px_-22px_rgb(193_154_70/0.45)] dark:hover:border-blue-300/30',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 mt-10 flex items-end justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/[0.07]">
      <h2 className="font-display text-2xl font-medium tracking-tight">{children}</h2>
      {aside}
    </div>
  )
}

type Tone = 'slate' | 'blue' | 'green' | 'amber' | 'red'
const tones: Record<Tone, string> = {
  slate: 'bg-slate-900/[0.06] text-slate-700 ring-slate-900/10 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10',
  blue: 'bg-blue-500/10 text-blue-800 ring-blue-600/25 dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-300/25',
  green: 'bg-emerald-500/10 text-emerald-800 ring-emerald-600/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-300/25',
  amber: 'bg-amber-500/10 text-amber-800 ring-amber-600/25 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-300/25',
  red: 'bg-red-500/10 text-red-800 ring-red-600/25 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-300/25',
}
export function Badge({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset', tones[tone])}>
      {children}
    </span>
  )
}

export function Spinner({ label = t('Loading…') }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-14 text-sm text-slate-500" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-500 dark:border-white/15 dark:border-t-blue-300" />
      {label}
    </div>
  )
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-white/12">
      <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="font-display text-lg font-medium">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 animate-rise">
      <div>
        <h1 className="font-display text-[2rem] font-medium leading-tight tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade items-start justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cx(
          'my-8 w-full animate-pop rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-slate-900',
          wide ? 'max-w-5xl' : 'max-w-lg',
        )}
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-medium tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            aria-label={t('Close')}
            className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-900/5 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="relative overflow-hidden !p-4">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent" />
      <div className="eyebrow">{label}</div>
      <div className="num mt-2 font-display text-3xl font-medium leading-none tracking-tight">{value}</div>
      {hint && <div className="mt-1.5 text-xs text-slate-500">{hint}</div>}
    </Card>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div
      role="tablist"
      className="mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-900/[0.03] p-1 dark:border-white/[0.07] dark:bg-white/[0.03]"
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={cx(
            'whitespace-nowrap rounded-xl px-4 py-1.5 text-sm font-medium transition-all',
            t.value === value
              ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-blue-200'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
