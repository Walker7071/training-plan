import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import type { Overview } from '../api/types'
import { formatDate, formatVolume } from '../lib/format'
import BodyMap, { BodyLegend } from './body/BodyMap'
import { CHART, tooltipStyle } from '../lib/chartTheme'
import { Card, Empty, Spinner, StatTile } from './ui'

/** Kafelki, wykres tygodniowy, mapa ciepła mięśni i rekordy – dla siebie lub podopiecznego (userId). */
export default function StatsPanels({ userId }: { userId?: number }) {
  const q = useQuery({
    queryKey: ['stats', 'overview', userId ?? 'me'],
    queryFn: async () => (await api.get<Overview>('/stats/overview', { params: { userId } })).data,
  })
  if (q.isLoading) return <Spinner />
  const o = q.data
  if (!o) return null

  const weekly = o.weekly.map((w) => ({ ...w, label: new Date(w.weekStart).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' }) }))
  const empty = o.workoutsTotal === 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Treningi w tym tygodniu" value={o.workoutsThisWeek} />
        <StatTile label="Wszystkie treningi" value={o.workoutsTotal} />
        <StatTile label="Objętość (30 dni)" value={formatVolume(o.volumeLast30Days)} hint="serie × powtórzenia × ciężar" />
        <StatTile label="Seria tygodni" value={o.currentStreakWeeks} hint="kolejnych tygodni z treningiem" />
      </div>

      {empty ? (
        <Empty title="Brak zapisanych treningów">Zapisane w dzienniku treningi pojawią się tutaj w postaci wykresów i mapy mięśni.</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <Card>
              <h3 className="eyebrow mb-3">Objętość tygodniowa (kg)</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekly}>
                    <defs><linearGradient id="goldBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e6cd92" /><stop offset="100%" stopColor="#a8812f" /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="2 6" stroke={CHART.grid} vertical={false} />
                    <XAxis dataKey="label" tick={CHART.axis} axisLine={CHART.axisLine} tickLine={false} />
                    <YAxis tick={CHART.axis} axisLine={false} tickLine={false} width={48} />
                    <Tooltip {...tooltipStyle} formatter={(v: number, n: string) => (n === 'volume' ? [formatVolume(v), 'Objętość'] : [v, 'Treningi'])} />
                    <Bar dataKey="volume" fill="url(#goldBar)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <h3 className="eyebrow mb-3">Ostatnie rekordy (szac. 1RM)</h3>
              {o.records.length === 0 ? (
                <p className="text-sm text-slate-500">Zapisz serie z ciężarem, aby zobaczyć rekordy.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-500">
                    <tr><th className="py-1">Ćwiczenie</th><th>Maks. ciężar</th><th>Szac. 1RM</th><th>Data</th></tr>
                  </thead>
                  <tbody>
                    {o.records.map((r) => (
                      <tr key={r.exerciseId} className="border-t border-slate-200/70 dark:border-white/[0.06]">
                        <td className="py-1.5 font-medium">{r.exerciseName}</td>
                        <td>{r.maxWeight} kg</td>
                        <td>{r.estOneRm} kg</td>
                        <td className="text-slate-500">{formatDate(r.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>
          <Card>
            <h3 className="eyebrow mb-3 text-center">Mapa obciążenia mięśni (30 dni)</h3>
            <BodyMap values={o.muscleVolume30d} mode="heat" />
            <div className="mt-2"><BodyLegend mode="heat" /></div>
          </Card>
        </div>
      )}
    </div>
  )
}
