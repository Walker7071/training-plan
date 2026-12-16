import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { api } from '../api/client'
import type { Difficulty, Equipment, Exercise, ExerciseCategory, Page } from '../api/types'
import { CATEGORY, DIFFICULTY, EQUIPMENT, STATUS, enumOptions } from '../lib/labels'
import { useDebounced } from '../lib/hooks'
import BodyMap, { BodyLegend, muscleValues } from './body/BodyMap'
import { muscleName } from '../lib/muscles'
import { Badge, Button, Card, Empty, Input, Select, Spinner, cx } from './ui'
import TutorialLink from './Tutorial'
import { useAuth } from '../auth/AuthContext'
import { t } from '../i18n'

interface Props {
  /** picker mode (plan editor / log): shows an add button on every exercise */
  onPick?: (ex: Exercise) => void
  pickLabel?: string
  /** extra actions on an exercise (edit, delete…) */
  actions?: (ex: Exercise) => ReactNode
  /** approved + mine only (default); an admin can filter by status */
  compact?: boolean
}

/**
 * Exercise library browser with the human model: hovering or clicking an exercise
 * highlights the muscles involved, and clicking a muscle on the figure filters the list.
 */
export default function ExerciseBrowser({ onPick, pickLabel = t('Add'), actions, compact }: Props) {
  const { hasRole } = useAuth()
  const [q, setQ] = useState('')
  const [equipment, setEquipment] = useState<Equipment | ''>('')
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('')
  const [category, setCategory] = useState<ExerciseCategory | ''>('')
  const [status, setStatus] = useState('')
  const [mine, setMine] = useState(false)
  const [muscle, setMuscle] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [hovered, setHovered] = useState<Exercise | null>(null)
  const [selected, setSelected] = useState<Exercise | null>(null)
  const dq = useDebounced(q)

  const params = { q: dq || undefined, muscle: muscle || undefined, equipment: equipment || undefined, difficulty: difficulty || undefined, category: category || undefined, status: status || undefined, mine, page, size: compact ? 12 : 18 }
  const list = useQuery({
    queryKey: ['exercises', params],
    queryFn: async () => (await api.get<Page<Exercise>>('/exercises', { params })).data,
    placeholderData: keepPreviousData,
  })

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(0)
  }

  const active = hovered ?? selected
  const values = active ? muscleValues(active.muscles) : muscle ? { [muscle]: 1 } : {}

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <div className="lg:sticky lg:top-20 lg:self-start">
        <Card>
          <div className="mb-2 min-h-[2.5rem] text-center">
            {active ? (
              <>
                <div className="text-sm font-semibold leading-tight">{active.name}</div>
                <div className="text-xs text-slate-500">
                  {active.muscles.filter((m) => m.role === 'PRIMARY').map((m) => m.muscleName).join(', ')}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-500">{t('Hover an exercise to see the muscles involved – or click a muscle to filter the list.')}</div>
            )}
          </div>
          <BodyMap values={values} selected={muscle} onSelect={(c) => reset(setMuscle)(muscle === c ? null : c)} />
          <div className="mt-2">
            <BodyLegend />
          </div>
          {muscle && (
            <div className="mt-3 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-1.5 text-sm dark:bg-blue-950/50">
              <span>
                {t('Filter:')} <b>{muscleName(muscle)}</b>
              </span>
              <button className="text-blue-700 hover:underline dark:text-blue-300" onClick={() => reset(setMuscle)(null)}>
                {t('clear')}
              </button>
            </div>
          )}
        </Card>
      </div>

      <div className="min-w-0">
        <div className="mb-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Input placeholder={t('Search exercises…')} value={q} onChange={(e) => reset(setQ)(e.target.value)} aria-label={t('Search exercises')} className="xl:col-span-2" />
          <Select value={equipment} onChange={(e) => reset(setEquipment)(e.target.value as Equipment | '')} aria-label={t('Equipment')}>
            <option value="">{t('All equipment')}</option>
            {enumOptions(EQUIPMENT).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          <Select value={difficulty} onChange={(e) => reset(setDifficulty)(e.target.value as Difficulty | '')} aria-label={t('Level')}>
            <option value="">{t('Any level')}</option>
            {enumOptions(DIFFICULTY).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          <Select value={category} onChange={(e) => reset(setCategory)(e.target.value as ExerciseCategory | '')} aria-label={t('Category')}>
            <option value="">{t('Any category')}</option>
            {enumOptions(CATEGORY).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          {hasRole('ADMIN') && (
            <Select value={status} onChange={(e) => reset(setStatus)(e.target.value)} aria-label="Status">
              <option value="">{t('Any status')}</option>
              {enumOptions(STATUS).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-blue-500)]" checked={mine} onChange={(e) => reset(setMine)(e.target.checked)} /> {t('My submissions only')}
          </label>
        </div>

        {list.isLoading ? (
          <Spinner />
        ) : !list.data?.content.length ? (
          <Empty title={t('No exercises match your filters')} />
        ) : (
          <>
            <ul className={cx('grid gap-2', !compact && '2xl:grid-cols-2')}>
              {list.data.content.map((ex) => (
                <li
                  key={ex.id}
                  onMouseEnter={() => setHovered(ex)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(ex)}
                  onBlur={() => setHovered(null)}
                  className={cx(
                    'rounded-2xl border bg-white/70 p-4 transition-all dark:bg-white/[0.03]',
                    selected?.id === ex.id ? 'border-blue-500/60 ring-1 ring-blue-500/40 dark:bg-blue-400/[0.04]' : 'border-slate-200 hover:border-slate-300 dark:border-white/[0.07] dark:hover:border-white/20',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    {ex.imageUrl && <img src={ex.imageUrl} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/10" />}
                    <button className="min-w-0 flex-1 text-left" onClick={() => setSelected(selected?.id === ex.id ? null : ex)} aria-expanded={selected?.id === ex.id}>
                      <div className="font-display text-lg font-medium leading-tight tracking-tight">{ex.name}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge tone="blue">{EQUIPMENT[ex.equipment]}</Badge>
                        <Badge>{DIFFICULTY[ex.difficulty]}</Badge>
                        {ex.category !== 'STRENGTH' && <Badge tone="green">{CATEGORY[ex.category]}</Badge>}
                        {ex.status !== 'APPROVED' && <Badge tone={ex.status === 'PENDING' ? 'amber' : 'red'}>{STATUS[ex.status]}</Badge>}
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {actions?.(ex)}
                      {onPick && (
                        <Button size="sm" onClick={() => onPick(ex)}>
                          + {pickLabel}
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-500">
                   <span>
                    {ex.muscles.filter((m) => m.role === 'PRIMARY').map((m) => m.muscleName).join(' · ')}
                    {ex.muscles.some((m) => m.role === 'SECONDARY') && (
                      <span className="opacity-70"> + {ex.muscles.filter((m) => m.role === 'SECONDARY').map((m) => m.muscleName).join(', ')}</span>
                    )}
                   </span>
                   <TutorialLink name={ex.name} videoUrl={ex.videoUrl} compact />
                  </div>
                  {selected?.id === ex.id && (
                    <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 text-sm dark:border-slate-800">
                      {ex.imageUrl && <img src={ex.imageUrl} alt={t('Photo: {name}', { name: ex.name })} loading="lazy" className="max-h-64 w-full rounded-xl object-cover" />}
                      {ex.description && <p>{ex.description}</p>}
                      {ex.instructions && <p className="whitespace-pre-line text-slate-600 dark:text-slate-300">{ex.instructions}</p>}
                      {ex.rejectionReason && <p className="text-red-600">{t('Rejection reason:')} {ex.rejectionReason}</p>}
                      {ex.createdByName && <p className="text-xs text-slate-500">{t('Author:')} {ex.createdByName}</p>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
              <span>
                {list.data.totalElements} {t('exercises · page')} {list.data.number + 1} {t('of')} {Math.max(1, list.data.totalPages)}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-3.5 w-3.5" /> {t('Previous')}
                </Button>
                <Button variant="secondary" size="sm" disabled={page + 1 >= list.data.totalPages} onClick={() => setPage((p) => p + 1)}>
                  {t('Next')} <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
