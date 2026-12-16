import { useEffect, useMemo, useRef, useState } from 'react'
import { Flag, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Exercise, Workout, WorkoutSet } from '../api/types'
import BodyMap, { BodyLegend } from '../components/body/BodyMap'
import ExerciseBrowser from '../components/ExerciseBrowser'
import TutorialLink from '../components/Tutorial'
import { Button, Card, ErrorBox, Modal, Spinner, Textarea, cx } from '../components/ui'
import { formatDateTime, formatVolume } from '../lib/format'
import { enqueueSet, isNetworkError } from '../lib/offlineQueue'
import { intlLocale, t } from '../i18n'

const REST_DEFAULT = 90

function RestTimer({ seconds, onClose }: { seconds: number; onClose: () => void }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((l) => l - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  const mm = Math.floor(Math.max(left, 0) / 60)
  const ss = String(Math.max(left, 0) % 60).padStart(2, '0')
  return (
    <div
      className={cx('fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-2xl px-4 py-3 text-white shadow-lg', left <= 0 ? 'bg-emerald-600' : 'bg-slate-900')}
      role="timer"
    >
      <div>
        <div className="text-[11px] uppercase tracking-wide opacity-70">{t('Rest')}</div>
        <div className="text-2xl font-bold tabular-nums">{left <= 0 ? t('Done!') : `${mm}:${ss}`}</div>
      </div>
      <div className="flex flex-col gap-1">
        <button className="rounded bg-white/20 px-2 py-0.5 text-xs hover:bg-white/30" onClick={() => setLeft((l) => l + 15)}>+15 s</button>
        <button className="rounded bg-white/20 px-2 py-0.5 text-xs hover:bg-white/30" onClick={onClose}>{t('Close')}</button>
      </div>
    </div>
  )
}

export default function WorkoutSession() {
  const { id } = useParams()
  const workoutId = Number(id)
  const navigate = useNavigate()
  const qc = useQueryClient()

  const q = useQuery({ queryKey: ['workout', workoutId], queryFn: async () => (await api.get<Workout>(`/workouts/${workoutId}`)).data, staleTime: Infinity })
  const [sets, setSets] = useState<WorkoutSet[] | null>(null)
  const [notes, setNotes] = useState('')
  const [dirty, setDirty] = useState(false)
  const [timer, setTimer] = useState<{ seconds: number; nonce: number } | null>(null)
  const [picker, setPicker] = useState(false)
  const [saved, setSaved] = useState<Date | null>(null)
  const initialised = useRef(false)
  // changes to individual set values (weight, reps, RPE, ✓) – saved per set, without sending the whole session
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set())
  const [setError, setSetError] = useState('')
  const setsRef = useRef<WorkoutSet[] | null>(null)
  setsRef.current = sets

  useEffect(() => {
    if (q.data && !initialised.current) {
      initialised.current = true
      setSets(q.data.sets)
      setNotes(q.data.notes ?? '')
    }
  }, [q.data])

  const save = useMutation({
    mutationFn: async ({ finish }: { finish: boolean }) =>
      (
        await api.put<Workout>(`/workouts/${workoutId}`, {
          notes,
          finish,
          sets: (sets ?? []).map((s) => ({
            exerciseId: s.exerciseId,
            exercisePosition: s.exercisePosition,
            setNumber: s.setNumber,
            plannedReps: s.plannedReps ?? null,
            reps: s.reps ?? null,
            weight: s.weight ?? null,
            rpe: s.rpe ?? null,
            completed: s.completed,
          })),
        })
      ).data,
    onSuccess: (w, { finish }) => {
      qc.setQueryData(['workout', workoutId], w)
      qc.invalidateQueries({ queryKey: ['workouts'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setDirty(false)
      setDirtyKeys(new Set())
      setSetError('')
      setSaved(new Date())
      if (finish) navigate('/workouts')
    },
  })

  // autosave 2 s after the last change
  useEffect(() => {
    if (!dirty || save.isPending) return
    const t = setTimeout(() => save.mutate({ finish: false }), 2000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, sets, notes])

  // per-set autosave 0.7 s after the last change; offline the set goes to the offline queue
  useEffect(() => {
    if (!dirtyKeys.size || dirty) return
    const t = setTimeout(async () => {
      const keys = [...dirtyKeys]
      setDirtyKeys(new Set())
      for (const k of keys) {
        const s = (setsRef.current ?? []).find((x) => `${x.exercisePosition}:${x.setNumber}` === k)
        if (!s) continue
        const body = {
          exerciseId: s.exerciseId,
          exercisePosition: s.exercisePosition,
          setNumber: s.setNumber,
          plannedReps: s.plannedReps ?? null,
          reps: s.reps ?? null,
          weight: s.weight ?? null,
          rpe: s.rpe ?? null,
          completed: s.completed,
        }
        try {
          await api.put(`/workouts/${workoutId}/sets`, body)
          setSaved(new Date())
          setSetError('')
        } catch (e) {
          if (isNetworkError(e)) enqueueSet({ workoutId, body })
          else setSetError(errorMessage(e))
        }
      }
      qc.invalidateQueries({ queryKey: ['stats'] })
    }, 700)
    return () => clearTimeout(t)
  }, [dirtyKeys, dirty, workoutId, qc])

  const del = useMutation({
    mutationFn: async () => api.delete(`/workouts/${workoutId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workouts'] })
      navigate('/workouts')
    },
  })

  const groups = useMemo(() => {
    const m = new Map<number, { exerciseId: number; name: string; videoUrl?: string; sets: WorkoutSet[] }>()
    for (const s of sets ?? []) {
      if (!m.has(s.exercisePosition)) m.set(s.exercisePosition, { exerciseId: s.exerciseId, name: s.exerciseName, videoUrl: s.videoUrl, sets: [] })
      m.get(s.exercisePosition)!.sets.push(s)
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [sets])

  // muscles that already worked in this workout
  const exerciseIds = [...new Set(groups.map(([, g]) => g.exerciseId))].sort((a, b) => a - b)
  const exercisesQuery = useQuery({
    queryKey: ['exercises', 'by-ids', exerciseIds.join(',')],
    enabled: exerciseIds.length > 0,
    queryFn: async () => {
      const res = await Promise.all(exerciseIds.map((eid) => api.get<Exercise>(`/exercises/${eid}`).then((r) => r.data)))
      return Object.fromEntries(res.map((e) => [e.id, e]))
    },
  })
  const worked = useMemo(() => {
    const out: Record<string, number> = {}
    for (const s of sets ?? []) {
      if (!s.completed) continue
      for (const m of exercisesQuery.data?.[s.exerciseId]?.muscles ?? []) out[m.muscleCode] = (out[m.muscleCode] ?? 0) + (m.role === 'PRIMARY' ? 1 : 0.5)
    }
    return out
  }, [sets, exercisesQuery.data])

  if (q.isLoading || sets === null) return q.isError ? <ErrorBox message={errorMessage(q.error)} /> : <Spinner />
  const w = q.data!

  const patch = (pos: number, setNumber: number, p: Partial<WorkoutSet>) => {
    setSets((prev) => (prev ?? []).map((s) => (s.exercisePosition === pos && s.setNumber === setNumber ? { ...s, ...p } : s)))
    setDirtyKeys((prev) => new Set(prev).add(`${pos}:${setNumber}`))
  }
  const addSet = (pos: number) => {
    setSets((prev) => {
      const list = prev ?? []
      const inGroup = list.filter((s) => s.exercisePosition === pos)
      const last = inGroup[inGroup.length - 1]
      return [...list, { exerciseId: last.exerciseId, exerciseName: last.exerciseName, videoUrl: last.videoUrl, exercisePosition: pos, setNumber: last.setNumber + 1, plannedReps: last.plannedReps, reps: null, weight: last.weight, rpe: null, completed: false }]
    })
    setDirty(true)
  }
  const removeSet = (pos: number, setNumber: number) => {
    setSets((prev) => (prev ?? []).filter((s) => !(s.exercisePosition === pos && s.setNumber === setNumber)))
    setDirty(true)
  }
  const addExercise = (ex: Exercise) => {
    setSets((prev) => {
      const list = prev ?? []
      const pos = list.length ? Math.max(...list.map((s) => s.exercisePosition)) + 1 : 0
      return [...list, { exerciseId: ex.id, exerciseName: ex.name, videoUrl: ex.videoUrl, exercisePosition: pos, setNumber: 1, plannedReps: null, reps: null, weight: null, rpe: null, completed: false }]
    })
    setDirty(true)
    setPicker(false)
  }

  const completed = (sets ?? []).filter((s) => s.completed)
  const volume = completed.reduce((a, s) => a + (s.weight ?? 0) * (s.reps ?? 0), 0)
  const cell = 'num w-20 rounded-lg border border-slate-300 bg-white/80 px-2.5 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:focus:border-blue-400/70'

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{w.dayName ?? t('Training')}</h1>
            <p className="text-sm text-slate-500">
              {w.planName && `${w.planName} · `}
              {formatDateTime(w.startedAt)}
              {w.finishedAt && t(' · finished')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">
              {save.isPending ? t('Saving…') : dirty || dirtyKeys.size ? t('Unsaved changes') : saved ? t('Saved {time}', { time: saved.toLocaleTimeString(intlLocale()) }) : ''}
            </span>
            <Button variant="secondary" disabled={save.isPending || (!dirty && !dirtyKeys.size)} onClick={() => save.mutate({ finish: false })}>{t('Save')}</Button>
            {!w.finishedAt && <Button disabled={save.isPending} onClick={() => save.mutate({ finish: true })}><Flag className="h-4 w-4" /> {t('Finish workout')}</Button>}
            <Button variant="ghost" onClick={() => confirm(t('Delete this workout from your log?')) && del.mutate()}>{t('Delete')}</Button>
          </div>
        </div>
        {save.isError && <div className="mb-3"><ErrorBox message={errorMessage(save.error)} /></div>}
        {setError && <div className="mb-3"><ErrorBox message={setError} /></div>}

        <div className="space-y-3">
          {groups.map(([pos, g]) => (
            <Card key={pos}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex flex-wrap items-center gap-2 font-semibold">{g.name} <TutorialLink name={g.name} videoUrl={g.videoUrl} compact /></h3>
                <Button size="sm" variant="ghost" onClick={() => addSet(pos)}>{t('+ set')}</Button>
              </div>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="w-10 py-1">{t('Set')}</th><th>{t('Target')}</th><th>{t('Load (kg)')}</th><th>{t('Reps')}</th><th>RPE</th><th className="w-10 text-center">✓</th><th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {g.sets.map((s) => (
                    <tr key={s.setNumber} className={cx('border-t border-slate-200/70 dark:border-white/[0.06]', s.completed && 'bg-emerald-500/[0.07]')}>
                      <td className="py-1.5 font-medium">{s.setNumber}</td>
                      <td className="text-slate-500">{s.plannedReps ? t('{n} reps', { n: s.plannedReps }) : '–'}</td>
                      <td><input aria-label={t('Load, set {n}', { n: s.setNumber })} type="number" inputMode="decimal" step={0.5} min={0} className={cell} value={s.weight ?? ''} onChange={(e) => patch(pos, s.setNumber, { weight: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                      <td><input aria-label={t('Reps, set {n}', { n: s.setNumber })} type="number" inputMode="numeric" min={0} className={cell} value={s.reps ?? ''} onChange={(e) => patch(pos, s.setNumber, { reps: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                      <td><input aria-label={t('RPE, set {n}', { n: s.setNumber })} type="number" inputMode="decimal" step={0.5} min={0} max={10} className={cx(cell, 'w-16')} value={s.rpe ?? ''} onChange={(e) => patch(pos, s.setNumber, { rpe: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          aria-label={t('Set {n} completed', { n: s.setNumber })}
                          className="h-5 w-5 accent-[var(--color-blue-500)]"
                          checked={s.completed}
                          onChange={(e) => {
                            const done = e.target.checked
                            patch(pos, s.setNumber, { completed: done, reps: done && s.reps == null ? (s.plannedReps ?? null) : s.reps })
                            if (done) setTimer({ seconds: REST_DEFAULT, nonce: Date.now() })
                          }}
                        />
                      </td>
                      <td><button className="text-slate-400 hover:text-red-600" aria-label={t('Remove set {n}', { n: s.setNumber })} onClick={() => removeSet(pos, s.setNumber)}><X className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ))}
          {!groups.length && <Card><p className="text-sm text-slate-500">{t('This workout has no exercises yet – add the first one.')}</p></Card>}
          <Button variant="secondary" onClick={() => setPicker(true)}>{t('+ Add exercise')}</Button>
        </div>

        <div className="mt-4">
          <Textarea placeholder={t('Workout notes (how you feel, remarks…)')} value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true) }} />
        </div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <Card>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div><div className="text-2xl font-bold">{completed.length}</div><div className="text-xs text-slate-500">{t('sets completed')}</div></div>
            <div><div className="text-2xl font-bold">{formatVolume(volume)}</div><div className="text-xs text-slate-500">{t('volume')}</div></div>
          </div>
        </Card>
        <Card>
          <h3 className="mb-2 text-center text-sm font-semibold">{t('Muscles worked in this workout')}</h3>
          <BodyMap values={worked} mode="heat" />
          <div className="mt-2"><BodyLegend mode="heat" /></div>
        </Card>
      </aside>

      {timer && <RestTimer key={timer.nonce} seconds={timer.seconds} onClose={() => setTimer(null)} />}
      {picker && (
        <Modal title={t('Add exercise to workout')} wide onClose={() => setPicker(false)}>
          <ExerciseBrowser compact onPick={addExercise} />
        </Modal>
      )}
    </div>
  )
}
