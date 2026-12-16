import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Page, Plan, PlanSummary, Workout, WorkoutSummary } from '../api/types'
import { formatDateTime, formatDuration, formatVolume } from '../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner } from '../components/ui'

export function WorkoutList({ items, linkBase = '/workouts' }: { items: WorkoutSummary[]; linkBase?: string | null }) {
  return (
    <ul className="space-y-2">
      {items.map((w) => {
        const body = (
          <Card className="transition-shadow hover:shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">
                  {w.dayName ?? 'Trening'}
                  {w.planName && <span className="font-normal text-slate-500"> · {w.planName}</span>}
                </div>
                <div className="text-xs text-slate-500">{formatDateTime(w.startedAt)} · {formatDuration(w.startedAt, w.finishedAt)}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {!w.finishedAt && <Badge tone="amber">w trakcie</Badge>}
                <Badge tone="blue">{w.exerciseCount} ćwiczeń</Badge>
                <Badge>{w.completedSets} serii</Badge>
                <Badge tone="green">{formatVolume(w.totalVolume)}</Badge>
              </div>
            </div>
          </Card>
        )
        return <li key={w.id}>{linkBase ? <Link to={`${linkBase}/${w.id}`}>{body}</Link> : body}</li>
      })}
    </ul>
  )
}

export default function Workouts() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [page, setPage] = useState(0)
  const [starting, setStarting] = useState(false)
  const [planId, setPlanId] = useState('')
  const [dayId, setDayId] = useState('')
  const [freeName, setFreeName] = useState('')

  const list = useQuery({ queryKey: ['workouts', page], queryFn: async () => (await api.get<Page<WorkoutSummary>>('/workouts', { params: { page, size: 15 } })).data })
  const plans = useQuery({ queryKey: ['plans'], queryFn: async () => (await api.get<PlanSummary[]>('/plans')).data, enabled: starting })
  const plan = useQuery({ queryKey: ['plan', Number(planId)], queryFn: async () => (await api.get<Plan>(`/plans/${planId}`)).data, enabled: !!planId })

  const start = useMutation({
    mutationFn: async () => (await api.post<Workout>('/workouts', dayId ? { dayId: Number(dayId) } : { name: freeName || undefined })).data,
    onSuccess: (w) => {
      qc.invalidateQueries({ queryKey: ['workouts'] })
      navigate(`/workouts/${w.id}`)
    },
  })

  return (
    <>
      <PageHeader title="Dziennik treningowy" subtitle="Historia i zapis treningów" actions={<Button onClick={() => setStarting(true)}>▶ Rozpocznij trening</Button>} />
      {list.isLoading ? (
        <Spinner />
      ) : !list.data?.content.length ? (
        <Empty title="Dziennik jest pusty">Rozpocznij pierwszy trening z planu albo trening wolny.</Empty>
      ) : (
        <>
          <WorkoutList items={list.data.content} />
          <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
            <span>Strona {list.data.number + 1} z {Math.max(1, list.data.totalPages)}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-3.5 w-3.5" /> Nowsze</Button>
              <Button variant="secondary" size="sm" disabled={page + 1 >= list.data.totalPages} onClick={() => setPage((p) => p + 1)}>Starsze <ChevronRight className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        </>
      )}

      {starting && (
        <Modal title="Rozpocznij trening" onClose={() => setStarting(false)}>
          <div className="space-y-3">
            <Field label="Z planu">
              <Select value={planId} onChange={(e) => { setPlanId(e.target.value); setDayId('') }}>
                <option value="">— trening wolny (bez planu) —</option>
                {plans.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            {planId ? (
              <Field label="Dzień treningowy">
                <Select value={dayId} onChange={(e) => setDayId(e.target.value)}>
                  <option value="">Wybierz dzień…</option>
                  {plan.data?.days.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.exercises.length} ćw.)</option>)}
                </Select>
              </Field>
            ) : (
              <Field label="Nazwa treningu (opcjonalnie)"><Input value={freeName} onChange={(e) => setFreeName(e.target.value)} maxLength={100} /></Field>
            )}
            {start.isError && <ErrorBox message={errorMessage(start.error)} />}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setStarting(false)}>Anuluj</Button>
              <Button disabled={start.isPending || (!!planId && !dayId)} onClick={() => start.mutate()}>Start</Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
