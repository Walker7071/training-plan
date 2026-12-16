import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART, tooltipStyle } from '../lib/chartTheme'
import { api } from '../api/client'
import type { Exercise, ExercisePoint, RecordItem } from '../api/types'
import ExerciseBrowser from '../components/ExerciseBrowser'
import StatsPanels from '../components/StatsPanels'
import { Button, Card, Empty, Modal, PageHeader, Spinner } from '../components/ui'
import { formatDate } from '../lib/format'

/** Wykres progresji (szac. 1RM i maks. ciężar) wybranego ćwiczenia – dla siebie lub podopiecznego. */
export function ExerciseProgress({ userId }: { userId?: number }) {
  const [exercise, setExercise] = useState<Pick<Exercise, 'id' | 'name'> | null>(null)
  const [picking, setPicking] = useState(false)

  const records = useQuery({
    queryKey: ['stats', 'records', userId ?? 'me'],
    queryFn: async () => (await api.get<RecordItem[]>('/stats/records', { params: { userId } })).data,
  })
  const progress = useQuery({
    queryKey: ['stats', 'exercise', exercise?.id, userId ?? 'me'],
    enabled: !!exercise,
    queryFn: async () => (await api.get<ExercisePoint[]>(`/stats/exercises/${exercise!.id}`, { params: { userId } })).data,
  })

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Progresja w ćwiczeniu{exercise && `: ${exercise.name}`}</h3>
        <Button variant="secondary" size="sm" onClick={() => setPicking(true)}>{exercise ? 'Zmień ćwiczenie' : 'Wybierz ćwiczenie'}</Button>
      </div>
      {!exercise ? (
        <>
          <p className="mb-2 text-sm text-slate-500">Wybierz ćwiczenie z bazy lub kliknij jeden z rekordów:</p>
          {records.isLoading ? (
            <Spinner />
          ) : (
            <div className="flex flex-wrap gap-2">
              {records.data?.map((r) => (
                <button
                  key={r.exerciseId}
                  className="rounded-full border border-slate-300 px-3 py-1 text-sm hover:border-blue-400 hover:bg-blue-500/10 dark:border-white/10"
                  onClick={() => setExercise({ id: r.exerciseId, name: r.exerciseName })}
                >
                  {r.exerciseName} · {r.estOneRm} kg
                </button>
              ))}
              {!records.data?.length && <span className="text-sm text-slate-500">Brak zapisanych serii z ciężarem.</span>}
            </div>
          )}
        </>
      ) : progress.isLoading ? (
        <Spinner />
      ) : !progress.data?.length ? (
        <Empty title="Brak danych dla tego ćwiczenia" />
      ) : (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={progress.data.map((p) => ({ ...p, label: formatDate(p.date) }))}>
              <CartesianGrid strokeDasharray="2 6" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" tick={CHART.axis} axisLine={CHART.axisLine} tickLine={false} />
              <YAxis tick={CHART.axis} axisLine={false} tickLine={false} width={44} domain={['auto', 'auto']} />
              <Tooltip {...tooltipStyle} />
              <Legend />
              <Line type="monotone" dataKey="estOneRm" name="Szac. 1RM (kg)" stroke={CHART.gold} strokeWidth={2} dot />
              <Line type="monotone" dataKey="maxWeight" name="Maks. ciężar (kg)" stroke={CHART.coral} strokeWidth={2} dot />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {picking && (
        <Modal title="Wybierz ćwiczenie" wide onClose={() => setPicking(false)}>
          <ExerciseBrowser
            compact
            pickLabel="Wybierz"
            onPick={(e) => {
              setExercise({ id: e.id, name: e.name })
              setPicking(false)
            }}
          />
        </Modal>
      )}
    </Card>
  )
}

export default function Progress() {
  return (
    <>
      <PageHeader title="Postępy" subtitle="Wykresy objętości, rekordy i progresja w ćwiczeniach" />
      <div className="space-y-4">
        <StatsPanels />
        <ExerciseProgress />
      </div>
    </>
  )
}
