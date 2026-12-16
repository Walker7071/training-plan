import { HEAD, MIRROR, MUSCLES, MUSCLE_NAMES, OUTLINE_HALF, VIEWBOX, type BodyView } from './bodyData'
import { cx } from '../ui'

export interface BodyMapProps {
  /** wartości 0–1 na kod mięśnia. W trybie `role`: 1 = główny, 0.5 = pomocniczy. W trybie `heat`: dowolna skala. */
  values: Record<string, number>
  mode?: 'role' | 'heat'
  /** w trybie heat: wartość odpowiadająca pełnemu nasyceniu (domyślnie max z values) */
  max?: number
  view?: BodyView | 'both'
  selected?: string | null
  onSelect?: (code: string) => void
  className?: string
  /** szerokość pojedynczego widoku (px); domyślnie dopasowuje się do kontenera */
  maxWidth?: number
}

function fillFor(value: number | undefined, mode: 'role' | 'heat', max: number): string {
  if (!value || value <= 0) return 'var(--body-base)'
  if (mode === 'role') return value >= 1 ? 'var(--body-primary)' : 'var(--body-secondary)'
  const pct = Math.round(Math.min(value / max, 1) * 85 + 15)
  return `color-mix(in srgb, var(--body-primary) ${pct}%, var(--body-base))`
}

function SingleView({ view, values, mode, max, selected, onSelect, maxWidth }: Required<Pick<BodyMapProps, 'values' | 'mode'>> & {
  view: BodyView
  max: number
  selected?: string | null
  onSelect?: (code: string) => void
  maxWidth?: number
}) {
  const shapes = MUSCLES.filter((m) => m.view === view)
  return (
    <svg
      viewBox={VIEWBOX}
      role="img"
      aria-label={view === 'front' ? 'Sylwetka – widok z przodu' : 'Sylwetka – widok z tyłu'}
      className={cx('body-map h-auto w-full', onSelect && 'interactive')}
      style={maxWidth ? { maxWidth } : undefined}
    >
      <g fill="var(--body-skin)" stroke="var(--body-skin)" strokeWidth="0.6">
        <path d={OUTLINE_HALF} />
        <path d={OUTLINE_HALF} transform={MIRROR} />
        <ellipse cx={HEAD.cx} cy={HEAD.cy} rx={HEAD.rx} ry={HEAD.ry} />
      </g>
      {shapes.map((m) => {
        const active = (values[m.code] ?? 0) > 0
        const isSel = selected === m.code
        const fill = fillFor(values[m.code], mode, max)
        const stroke = isSel ? '#d0a95a' : 'var(--body-skin)'
        const sw = isSel ? 1.6 : 0.8
        const half = m.paths.map((d, i) => <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />)
        return (
          <g
            key={m.code}
            data-muscle={m.code}
            data-active={active || undefined}
            onClick={onSelect ? () => onSelect(m.code) : undefined}
          >
            <title>{MUSCLE_NAMES[m.code] ?? m.code}</title>
            <g>{half}</g>
            <g transform={MIRROR}>{half}</g>
          </g>
        )
      })}
    </svg>
  )
}

/** Interaktywny model człowieka z podświetlanymi mięśniami (przód / tył / oba widoki). */
export default function BodyMap({ values, mode = 'role', max, view = 'both', selected, onSelect, className, maxWidth }: BodyMapProps) {
  const peak = max ?? Math.max(1, ...Object.values(values))
  const views: BodyView[] = view === 'both' ? ['front', 'back'] : [view]
  return (
    <div className={cx('flex items-start justify-center gap-2', className)}>
      {views.map((v) => (
        <div key={v} className="flex-1 text-center" style={maxWidth ? { maxWidth } : undefined}>
          <SingleView view={v} values={values} mode={mode} max={peak} selected={selected} onSelect={onSelect} maxWidth={maxWidth} />
          {view === 'both' && (
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{v === 'front' ? 'przód' : 'tył'}</span>
          )}
        </div>
      ))}
    </div>
  )
}

export function BodyLegend({ mode = 'role' }: { mode?: 'role' | 'heat' }) {
  return mode === 'role' ? (
    <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
      <span className="flex items-center gap-1.5">
        <i className="inline-block h-3 w-3 rounded-sm" style={{ background: 'var(--body-primary)' }} /> główny
      </span>
      <span className="flex items-center gap-1.5">
        <i className="inline-block h-3 w-3 rounded-sm" style={{ background: 'var(--body-secondary)' }} /> pomocniczy
      </span>
    </div>
  ) : (
    <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
      <span>mało</span>
      <i
        className="inline-block h-2.5 w-24 rounded-sm"
        style={{ background: 'linear-gradient(to right, var(--body-base), var(--body-primary))' }}
      />
      <span>dużo</span>
    </div>
  )
}

/** Zamienia listę mięśni ćwiczenia na wartości dla BodyMap (główny = 1, pomocniczy = 0.5). */
export function muscleValues(muscles: { muscleCode: string; role: 'PRIMARY' | 'SECONDARY' }[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const m of muscles) out[m.muscleCode] = Math.max(out[m.muscleCode] ?? 0, m.role === 'PRIMARY' ? 1 : 0.5)
  return out
}
