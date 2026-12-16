import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { api, downloadFile, errorMessage } from '../api/client'
import type { Day, DayExerciseRequest, Exercise, ExerciseMuscle, MuscleVolume, Plan, Workout } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import BodyMap, { BodyLegend, muscleValues } from '../components/body/BodyMap'
import { muscleName } from '../lib/muscles'
import ExerciseBrowser from '../components/ExerciseBrowser'
import TutorialLink from '../components/Tutorial'
import { Check, Download, GripVertical, Link2, Pencil, Play, Plus, X } from 'lucide-react'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, Spinner, Textarea, Tabs, cx } from '../components/ui'
import { t } from '../i18n'

// ───────────────────────── working model (day draft) ─────────────────────────

interface DraftEx {
  key: string
  exerciseId: number
  name: string
  videoUrl?: string
  muscles: ExerciseMuscle[]
  sets: number
  repsMin: number
  repsMax: number
  restSeconds: number | ''
  targetWeight: number | ''
  targetRpe: number | ''
  supersetGroup: number | ''
  notes: string
}
interface Draft {
  name: string
  notes: string
  exercises: DraftEx[]
}

let keyCounter = 0
const newKey = () => `k${++keyCounter}`

const toDraft = (d: Day): Draft => ({
  name: d.name,
  notes: d.notes ?? '',
  exercises: d.exercises.map((e) => ({
    key: `e${e.id}`,
    exerciseId: e.exerciseId,
    name: e.exerciseName,
    videoUrl: e.videoUrl,
    muscles: e.muscles,
    sets: e.sets,
    repsMin: e.repsMin,
    repsMax: e.repsMax,
    restSeconds: e.restSeconds ?? '',
    targetWeight: e.targetWeight ?? '',
    targetRpe: e.targetRpe ?? '',
    supersetGroup: e.supersetGroup ?? '',
    notes: e.notes ?? '',
  })),
})

/** A comparable form (without technical keys), used to detect unsaved changes. */
const fingerprint = (d: Draft) => JSON.stringify({ ...d, exercises: d.exercises.map(({ key: _key, muscles: _m, name: _n, videoUrl: _v, ...rest }) => rest) })

const numOrNull = (v: number | '') => (v === '' ? null : v)
function toRequest(d: Draft) {
  return {
    name: d.name.trim() || t('Day'),
    notes: d.notes.trim() || null,
    exercises: d.exercises.map<DayExerciseRequest>((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets,
      repsMin: e.repsMin,
      repsMax: Math.max(e.repsMax, e.repsMin),
      restSeconds: numOrNull(e.restSeconds),
      targetWeight: numOrNull(e.targetWeight),
      targetRpe: numOrNull(e.targetRpe),
      supersetGroup: numOrNull(e.supersetGroup),
      notes: e.notes.trim() || null,
    })),
  }
}

function draftVolume(d: Draft): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of d.exercises)
    for (const m of e.muscles) out[m.muscleCode] = (out[m.muscleCode] ?? 0) + e.sets * (m.role === 'PRIMARY' ? 1 : 0.5)
  return out
}

// ───────────────────────── drobne komponenty ─────────────────────────

function NumInput({ value, onChange, min, max, step, label, width = 'w-16', placeholder }: {
  value: number | ''
  onChange: (v: number | '') => void
  min?: number
  max?: number
  step?: number
  label: string
  width?: string
  placeholder?: string
}) {
  return (
    <label className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">
      {label}
      <input
        type="number"
        inputMode="decimal"
        value={value}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        className={cx(
          'num mt-1 block rounded-lg border border-slate-300 bg-white/80 px-2 py-1.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:focus:border-blue-400/70',
          width,
        )}
      />
    </label>
  )
}

function SortableDayTab({ day, active, dirty, onClick }: { day: Day; active: boolean; dirty: boolean; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: day.id })
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}
      title={t('Drag to reorder days')}
      className={cx(
        'shrink-0 cursor-grab rounded-full border px-4 py-1.5 text-sm font-medium transition-colors active:cursor-grabbing',
        active
          ? 'border-blue-500/60 bg-blue-500/15 text-blue-800 shadow-[0_0_0_1px_rgb(193_154_70/0.2)] dark:text-blue-200'
          : 'border-slate-200 bg-white/60 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white',
      )}
    >
      {day.name}
      {dirty && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-400 align-middle" aria-label={t('unsaved changes')} />}
    </button>
  )
}

function SortableExerciseRow({ ex, index, onChange, onRemove, onHover }: {
  ex: DraftEx
  index: number
  onChange: (patch: Partial<DraftEx>) => void
  onRemove: () => void
  onHover: (hovered: boolean) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: ex.key })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className="group/row rounded-2xl border border-slate-200 bg-white/80 p-4 transition-colors hover:border-blue-400/40 dark:border-white/[0.07] dark:bg-white/[0.03] dark:hover:border-blue-300/25"
    >
      <div className="flex items-start gap-2 sm:items-center">
        <button {...attributes} {...listeners} aria-label={t('Drag exercise')} className="cursor-grab select-none rounded-md p-1 text-slate-400 hover:bg-slate-900/5 hover:text-slate-700 active:cursor-grabbing dark:hover:bg-white/10 dark:hover:text-slate-200"><GripVertical className="h-4 w-4" /></button>
        <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-500/10 font-display text-sm font-semibold text-blue-700 ring-1 ring-inset ring-blue-500/30 dark:text-blue-300">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg font-medium leading-tight tracking-tight sm:truncate">{ex.name}</div>
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <span>{ex.muscles.filter((m) => m.role === 'PRIMARY').map((m) => m.muscleName).join(' · ')}</span>
            <TutorialLink name={ex.name} videoUrl={ex.videoUrl} compact />
          </div>
        </div>
        {ex.supersetGroup !== '' && <Badge tone="amber">{t('superset')} {ex.supersetGroup}</Badge>}
        <Button size="sm" variant="ghost" onClick={onRemove} aria-label={t('Remove {name}', { name: ex.name })}><X className="h-4 w-4" /></Button>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2.5 sm:pl-9">
        <NumInput label={t('Sets')} value={ex.sets} min={1} max={20} width="w-14" onChange={(v) => onChange({ sets: v === '' ? 1 : v })} />
        <NumInput label={t('Reps from')} value={ex.repsMin} min={1} max={100} width="w-16" onChange={(v) => onChange({ repsMin: v === '' ? 1 : v })} />
        <NumInput label={t('to')} value={ex.repsMax} min={1} max={100} width="w-16" onChange={(v) => onChange({ repsMax: v === '' ? 1 : v })} />
        <NumInput label={t('Rest (s)')} value={ex.restSeconds} min={0} max={900} step={15} width="w-20" onChange={(v) => onChange({ restSeconds: v })} />
        <NumInput label={t('Load (kg)')} value={ex.targetWeight} min={0} max={1000} step={0.5} width="w-20" onChange={(v) => onChange({ targetWeight: v })} />
        <NumInput label="RPE" value={ex.targetRpe} min={1} max={10} step={0.5} width="w-14" onChange={(v) => onChange({ targetRpe: v })} />
        <NumInput label={t('Superset')} value={ex.supersetGroup} min={1} max={20} width="w-16" placeholder="–" onChange={(v) => onChange({ supersetGroup: v })} />
        <label className="block min-w-[10rem] flex-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
          {t('Notes')}
          <input
            value={ex.notes}
            maxLength={500}
            onChange={(e) => onChange({ notes: e.target.value })}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white/80 px-2.5 py-1.5 text-sm normal-case tracking-normal text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
          />
        </label>
      </div>
    </li>
  )
}

// ───────────────────────── page ─────────────────────────

export default function PlanEditor() {
  const { id } = useParams()
  const planId = Number(id)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user } = useAuth()

  const planQuery = useQuery({ queryKey: ['plan', planId], queryFn: async () => (await api.get<Plan>(`/plans/${planId}`)).data })
  const volumeQuery = useQuery({
    queryKey: ['plan', planId, 'volume'],
    queryFn: async () => (await api.get<MuscleVolume>(`/plans/${planId}/muscle-volume`)).data,
  })
  const plan = planQuery.data

  const [activeId, setActiveId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [picker, setPicker] = useState(false)
  const [addedCount, setAddedCount] = useState(0)
  const [hoverRow, setHoverRow] = useState<DraftEx | null>(null)
  const [mapScope, setMapScope] = useState<'day' | 'plan'>('day')
  const [mapSelected, setMapSelected] = useState<string | null>(null)
  const [meta, setMeta] = useState<{ name: string; description: string } | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)
  const [exportBusy, setExportBusy] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const days = useMemo(() => plan?.days ?? [], [plan])
  const activeDay = days.find((d) => d.id === activeId) ?? days[0]

  useEffect(() => {
    if (!plan) return
    if (activeId === null || !plan.days.some((d) => d.id === activeId)) setActiveId(plan.days[0]?.id ?? null)
  }, [plan, activeId])

  const draft: Draft | undefined = activeDay ? (drafts[activeDay.id] ?? toDraft(activeDay)) : undefined

  const isDirty = useCallback(
    (day: Day) => !!drafts[day.id] && fingerprint(drafts[day.id]) !== fingerprint(toDraft(day)),
    [drafts],
  )
  const dirtyDays = days.filter(isDirty)

  useEffect(() => {
    if (!dirtyDays.length) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirtyDays.length])

  const updateDraft = (fn: (d: Draft) => Draft) => {
    if (!activeDay || !draft) return
    setDrafts((prev) => ({ ...prev, [activeDay.id]: fn(draft) }))
  }

  const applyPlan = (p: Plan) => {
    qc.setQueryData(['plan', planId], p)
    qc.invalidateQueries({ queryKey: ['plan', planId, 'volume'] })
    qc.invalidateQueries({ queryKey: ['plans'] })
  }
  const fail = (e: unknown) => setMessage({ tone: 'error', text: errorMessage(e) })

  // ── mutations ──
  const saveMeta = useMutation({
    mutationFn: async (m: { name: string; description: string }) => (await api.put<Plan>(`/plans/${planId}`, m)).data,
    onSuccess: (p) => {
      applyPlan(p)
      setMeta(null)
    },
    onError: fail,
  })
  const addDay = useMutation({
    mutationFn: async () => (await api.post<Plan>(`/plans/${planId}/days`, { name: t('Day {n}', { n: days.length + 1 }), exercises: [] })).data,
    onSuccess: (p) => {
      applyPlan(p)
      setActiveId(p.days[p.days.length - 1].id)
    },
    onError: fail,
  })
  const saveDay = useMutation({
    mutationFn: async ({ dayId, d }: { dayId: number; d: Draft }) => (await api.put<Plan>(`/plans/${planId}/days/${dayId}`, toRequest(d))).data,
    onSuccess: (p, { dayId }) => {
      applyPlan(p)
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[dayId]
        return next
      })
    },
    onError: fail,
  })
  const deleteDay = useMutation({
    mutationFn: async (dayId: number) => (await api.delete<Plan>(`/plans/${planId}/days/${dayId}`)).data,
    onSuccess: (p, dayId) => {
      applyPlan(p)
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[dayId]
        return next
      })
    },
    onError: fail,
  })
  const duplicateDay = useMutation({
    mutationFn: async (dayId: number) => (await api.post<Plan>(`/plans/${planId}/days/${dayId}/duplicate`)).data,
    onSuccess: (p) => {
      applyPlan(p)
      setActiveId(p.days[p.days.length - 1].id)
    },
    onError: fail,
  })
  const reorder = useMutation({
    mutationFn: async (dayIds: number[]) => (await api.put<Plan>(`/plans/${planId}/days-order`, { dayIds })).data,
    onSuccess: applyPlan,
    onError: (e) => {
      fail(e)
      qc.invalidateQueries({ queryKey: ['plan', planId] })
    },
  })
  const share = useMutation({
    mutationFn: async (on: boolean) => (on ? await api.post<Plan>(`/plans/${planId}/share`) : await api.delete<Plan>(`/plans/${planId}/share`)).data,
    onSuccess: applyPlan,
    onError: fail,
  })
  const duplicatePlan = useMutation({
    mutationFn: async () => (await api.post<Plan>(`/plans/${planId}/duplicate`)).data,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ['plans'] })
      navigate(`/plans/${p.id}`)
    },
    onError: fail,
  })
  const deletePlan = useMutation({
    mutationFn: async () => api.delete(`/plans/${planId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plans'] })
      navigate('/plans')
    },
    onError: fail,
  })
  const startWorkout = useMutation({
    mutationFn: async (dayId: number) => (await api.post<Workout>('/workouts', { dayId })).data,
    onSuccess: (w) => navigate(`/workouts/${w.id}`),
    onError: fail,
  })

  const saveAllDirty = async () => {
    for (const d of dirtyDays) await saveDay.mutateAsync({ dayId: d.id, d: drafts[d.id] })
  }

  const doExport = async (format: 'pdf' | 'docx' | 'txt') => {
    setExportBusy(true)
    setMessage(null)
    try {
      await saveAllDirty() // the export covers the saved version – save changes first
      await downloadFile(`/plans/${planId}/export?format=${format}`)
    } catch (e) {
      fail(e)
    } finally {
      setExportBusy(false)
    }
  }

  // ── dnd ──
  const onDaysDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = days.findIndex((d) => d.id === e.active.id)
    const to = days.findIndex((d) => d.id === e.over!.id)
    const order = arrayMove(days, from, to)
    qc.setQueryData<Plan>(['plan', planId], (p) => (p ? { ...p, days: order.map((d, i) => ({ ...d, position: i })) } : p))
    reorder.mutate(order.map((d) => d.id))
  }
  const onExercisesDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    updateDraft((d) => {
      const from = d.exercises.findIndex((x) => x.key === e.active.id)
      const to = d.exercises.findIndex((x) => x.key === e.over!.id)
      return { ...d, exercises: arrayMove(d.exercises, from, to) }
    })
  }

  const addExercise = (ex: Exercise) => {
    updateDraft((d) => ({
      ...d,
      exercises: [
        ...d.exercises,
        {
          key: newKey(),
          exerciseId: ex.id,
          name: ex.name,
          videoUrl: ex.videoUrl,
          muscles: ex.muscles,
          sets: ex.category === 'STRENGTH' ? 3 : 1,
          repsMin: ex.category === 'STRENGTH' ? 8 : 1,
          repsMax: ex.category === 'STRENGTH' ? 12 : 1,
          restSeconds: ex.category === 'STRENGTH' ? 90 : '',
          targetWeight: '',
          targetRpe: '',
          supersetGroup: '',
          notes: '',
        },
      ],
    }))
    setAddedCount((n) => n + 1)
  }

  // ── map ──
  const dayVolume = draft ? draftVolume(draft) : {}
  const planVolume = volumeQuery.data?.total ?? {}
  const heat = mapScope === 'day' ? dayVolume : planVolume
  const hoveredValues = hoverRow ? muscleValues(hoverRow.muscles) : null

  if (planQuery.isLoading) return <Spinner />
  if (planQuery.isError || !plan) return <ErrorBox message={planQuery.isError ? errorMessage(planQuery.error) : t('Plan not found')} />

  const isOwner = plan.ownerId === user?.id
  const shareUrl = plan.shareToken ? `${window.location.origin}/p/${plan.shareToken}` : null

  return (
    <div>
      {/* header */}
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4 animate-rise">
        <div className="min-w-0">
          {meta ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault()
                saveMeta.mutate(meta)
              }}
            >
              <Input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} maxLength={120} required autoFocus className="text-lg font-bold" />
              <Textarea value={meta.description} onChange={(e) => setMeta({ ...meta, description: e.target.value })} rows={2} placeholder={t('Plan description')} />
              <div className="flex gap-2">
                <Button size="sm" type="submit" disabled={saveMeta.isPending || !meta.name.trim()}>{t('Save')}</Button>
                <Button size="sm" type="button" variant="secondary" onClick={() => setMeta(null)}>{t('Cancel')}</Button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="flex items-center gap-2 font-display text-4xl font-medium leading-tight tracking-tight">
                {plan.name}
                <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-900/5 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white" aria-label={t('Rename and edit description')} onClick={() => setMeta({ name: plan.name, description: plan.description ?? '' })}><Pencil className="h-4 w-4" /></button>
              </h1>
              {plan.description && <p className="mt-0.5 text-sm text-slate-500">{plan.description}</p>}
              {!isOwner && <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">{t("Client's plan:")} <b>{plan.ownerName}</b></p>}
              {plan.createdByName && isOwner && <p className="mt-1 text-sm text-slate-500">{t('Prepared by trainer:')} {plan.createdByName}</p>}
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 dark:border-white/10" role="group" aria-label={t('Export plan')}>
            <span className="flex items-center pl-3 pr-1 text-slate-400"><Download className="h-3.5 w-3.5" /></span>
            {(['pdf', 'docx', 'txt'] as const).map((f) => (
              <button
                key={f}
                disabled={exportBusy}
                onClick={() => doExport(f)}
                className="px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-700 transition-colors hover:bg-blue-500/10 hover:text-blue-800 disabled:opacity-60 dark:text-slate-300 dark:hover:text-blue-200"
              >
                {f}
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => share.mutate(!plan.shareToken)} disabled={share.isPending}>
            <Link2 className="h-4 w-4" /> {plan.shareToken ? t('Stop sharing') : t('Share')}
          </Button>
          <Button variant="secondary" onClick={() => duplicatePlan.mutate()} disabled={duplicatePlan.isPending}>{t('Duplicate')}</Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (confirm(t('Delete the plan “{name}” together with all its days?', { name: plan.name }))) deletePlan.mutate()
            }}
          >
            {t('Delete')}
          </Button>
        </div>
      </div>

      {shareUrl && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm">
          <span>{t('Public link (read-only):')}</span>
          <input readOnly value={shareUrl} onFocus={(e) => e.target.select()} className="min-w-[16rem] flex-1 rounded-lg border border-emerald-500/30 bg-white/70 px-3 py-1.5 text-xs dark:bg-slate-900/60" />
          <Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(shareUrl)}>{t('Copy')}</Button>
        </div>
      )}
      {message && <div className="mb-3"><ErrorBox message={message.text} /></div>}

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {/* day tabs */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDaysDragEnd}>
              <SortableContext items={days.map((d) => d.id)} strategy={horizontalListSortingStrategy}>
                <div className="flex flex-wrap gap-2">
                  {days.map((d) => (
                    <SortableDayTab key={d.id} day={d} active={d.id === activeDay?.id} dirty={isDirty(d)} onClick={() => setActiveId(d.id)} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            <Button size="sm" variant="secondary" onClick={() => addDay.mutate()} disabled={addDay.isPending}><Plus className="h-3.5 w-3.5" /> {t('Day')}</Button>
          </div>

          {!activeDay || !draft ? (
            <Empty title={t('This plan has no training days yet')}>
              <Button onClick={() => addDay.mutate()}>{t('Add the first day')}</Button>
            </Empty>
          ) : (
            <Card>
              <div className="mb-3 flex flex-wrap items-end gap-3">
                <div className="min-w-[12rem] flex-1">
                  <Field label={t('Day name')}>
                    <Input value={draft.name} maxLength={100} onChange={(e) => updateDraft((d) => ({ ...d, name: e.target.value }))} />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => saveDay.mutate({ dayId: activeDay.id, d: draft })} disabled={!isDirty(activeDay) || saveDay.isPending}>
                    {saveDay.isPending ? t('Saving…') : isDirty(activeDay) ? t('Save day') : <><Check className="h-4 w-4" /> {t('Saved')}</>}
                  </Button>
                  {isDirty(activeDay) && (
                    <Button variant="secondary" onClick={() => setDrafts((p) => { const n = { ...p }; delete n[activeDay.id]; return n })}>{t('Undo changes')}</Button>
                  )}
                  {isOwner && (
                    <Button variant="secondary" disabled={startWorkout.isPending || isDirty(activeDay) || !activeDay.exercises.length} title={isDirty(activeDay) ? t('Save the day first') : undefined} onClick={() => startWorkout.mutate(activeDay.id)}>
                      <Play className="h-3.5 w-3.5" /> {t('Train')}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => duplicateDay.mutate(activeDay.id)}>{t('Duplicate day')}</Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      if (confirm(t('Delete the day “{name}”?', { name: activeDay.name }))) deleteDay.mutate(activeDay.id)
                    }}
                  >
                    {t('Delete day')}
                  </Button>
                </div>
              </div>

              <Field label={t('Day notes (optional)')}>
                <Textarea rows={2} value={draft.notes} onChange={(e) => updateDraft((d) => ({ ...d, notes: e.target.value }))} placeholder={t('e.g. 10 min warm-up, 3-1-1 tempo')} />
              </Field>

              <div className="mt-4">
                {draft.exercises.length === 0 ? (
                  <Empty title={t('This day has no exercises yet')}>{t('Add exercises from the library – the body model shows which muscles will work.')}</Empty>
                ) : (
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onExercisesDragEnd}>
                    <SortableContext items={draft.exercises.map((e) => e.key)} strategy={verticalListSortingStrategy}>
                      <ul className="space-y-2">
                        {draft.exercises.map((ex, i) => (
                          <SortableExerciseRow
                            key={ex.key}
                            ex={ex}
                            index={i}
                            onHover={(h) => setHoverRow(h ? ex : null)}
                            onChange={(patch) => updateDraft((d) => ({ ...d, exercises: d.exercises.map((x) => (x.key === ex.key ? { ...x, ...patch } : x)) }))}
                            onRemove={() => {
                              setHoverRow(null)
                              updateDraft((d) => ({ ...d, exercises: d.exercises.filter((x) => x.key !== ex.key) }))
                            }}
                          />
                        ))}
                      </ul>
                    </SortableContext>
                  </DndContext>
                )}
                <Button className="mt-4" variant="secondary" onClick={() => { setAddedCount(0); setPicker(true) }}><Plus className="h-4 w-4" /> {t('Add exercise')}</Button>
              </div>
            </Card>
          )}
        </div>

        {/* side panel: figure + analysis */}
        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Card>
            <Tabs
              tabs={[{ value: 'day', label: t('This day') }, { value: 'plan', label: t('Whole plan') }]}
              value={mapScope}
              onChange={setMapScope}
            />
            {hoveredValues ? (
              <>
                <p className="mb-1 truncate text-center text-xs font-medium">{hoverRow?.name}</p>
                <BodyMap values={hoveredValues} />
                <div className="mt-2"><BodyLegend /></div>
              </>
            ) : (
              <>
                <BodyMap values={heat} mode="heat" selected={mapSelected} onSelect={(c) => setMapSelected(mapSelected === c ? null : c)} />
                <div className="mt-2"><BodyLegend mode="heat" /></div>
                <p className="mt-2 min-h-[1.25rem] text-center text-xs text-slate-600 dark:text-slate-300">
                  {mapSelected
                    ? `${muscleName(mapSelected)}: ${t('{count} set|{count} sets', { count: Number((heat[mapSelected] ?? 0).toFixed(1).replace('.0', '')) })}`
                    : t('Click a muscle to see its volume. Hover an exercise to see its muscles.')}
                </p>
              </>
            )}
          </Card>
          <Card>
            <h3 className="eyebrow mb-3">{t('Plan analysis')}</h3>
            {volumeQuery.isLoading ? (
              <Spinner />
            ) : (
              <ul className="space-y-1.5 text-sm">
                {volumeQuery.data?.insights.map((i, idx) => (
                  <li
                    key={idx}
                    className={cx(
                      'rounded-xl px-3 py-2',
                      i.level === 'warning' && 'bg-amber-500/10 text-amber-900 ring-1 ring-inset ring-amber-500/25 dark:text-amber-200',
                      i.level === 'success' && 'bg-emerald-500/10 text-emerald-900 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-200',
                      i.level === 'info' && 'bg-slate-900/[0.04] text-slate-700 ring-1 ring-inset ring-slate-900/10 dark:bg-white/[0.04] dark:text-slate-300 dark:ring-white/10',
                    )}
                  >
                    {i.message}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-slate-400">{t('Analysis of the saved version of the plan; days are treated as one week. Primary muscle = 1 set, secondary = 0.5.')}</p>
          </Card>
        </aside>
      </div>

      {picker && (
        <Modal title={t('Add exercise to day')} wide onClose={() => setPicker(false)}>
          <ExerciseBrowser compact onPick={addExercise} pickLabel={t('Add')} />
          <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-white/[0.06]">
            <span className="text-sm text-slate-500">{addedCount > 0 ? t('Exercises added: {count}', { count: addedCount }) : t('You can add several exercises in a row.')}</span>
            <Button onClick={() => setPicker(false)}>{t('Done')}</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
