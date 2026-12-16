import { useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART, tooltipStyle } from '../lib/chartTheme'
import { api, errorMessage } from '../api/client'
import type { Measurement } from '../api/types'
import { formatDate } from '../lib/format'
import { Button, Card, Empty, ErrorBox, Field, Input, Spinner } from './ui'

const optNum = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null || (typeof v === 'number' && Number.isNaN(v)) ? undefined : v),
    z.coerce.number().min(min, `min ${min}`).max(max, `max ${max}`).optional(),
  )

const schema = z.object({
  measuredOn: z.string().min(1, 'Podaj datę'),
  weightKg: optNum(20, 500),
  bodyFatPercent: optNum(1, 70),
  chestCm: optNum(20, 300),
  waistCm: optNum(20, 300),
  hipsCm: optNum(20, 300),
  bicepsCm: optNum(10, 100),
  thighCm: optNum(20, 150),
})
type Values = z.infer<typeof schema>
type FormValues = { measuredOn: string } & Partial<Record<keyof Omit<Values, 'measuredOn'>, string | number>>

const FIELDS: { name: keyof Omit<Values, 'measuredOn'>; label: string }[] = [
  { name: 'weightKg', label: 'Waga (kg)' },
  { name: 'bodyFatPercent', label: 'Tkanka tłuszczowa (%)' },
  { name: 'chestCm', label: 'Klatka (cm)' },
  { name: 'waistCm', label: 'Talia (cm)' },
  { name: 'hipsCm', label: 'Biodra (cm)' },
  { name: 'bicepsCm', label: 'Biceps (cm)' },
  { name: 'thighCm', label: 'Udo (cm)' },
]

const today = () => new Date().toISOString().slice(0, 10)

/** Pomiary ciała: formularz (tylko dla siebie), wykres i tabela. */
export default function MeasurementsPanel({ userId, readOnly }: { userId?: number; readOnly?: boolean }) {
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const list = useQuery({
    queryKey: ['measurements', userId ?? 'me'],
    queryFn: async () => (await api.get<Measurement[]>('/measurements', { params: { userId } })).data,
  })
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) as unknown as Resolver<FormValues>, defaultValues: { measuredOn: today() } })

  const add = useMutation({
    mutationFn: async (v: Values) => (await api.post<Measurement>('/measurements', v)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['measurements'] })
      reset({ measuredOn: today() })
      setError('')
    },
    onError: (e) => setError(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/measurements/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['measurements'] }),
  })

  const data = [...(list.data ?? [])].reverse().map((m) => ({ ...m, label: formatDate(m.measuredOn) }))

  return (
    <div className="space-y-4">
      {!readOnly && (
        <Card>
          <h3 className="mb-3 font-semibold">Nowy pomiar</h3>
          <form onSubmit={handleSubmit((v) => add.mutate(v as Values))} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Data" error={errors.measuredOn?.message}><Input type="date" {...register('measuredOn')} /></Field>
            {FIELDS.map((f) => (
              <Field key={f.name} label={f.label} error={(errors as Record<string, { message?: string }>)[f.name]?.message}>
                <Input type="number" step="0.1" inputMode="decimal" {...register(f.name)} />
              </Field>
            ))}
            <div className="flex items-end"><Button type="submit" disabled={add.isPending} className="w-full">Zapisz pomiar</Button></div>
          </form>
          {error && <div className="mt-3"><ErrorBox message={error} /></div>}
        </Card>
      )}

      {list.isLoading ? (
        <Spinner />
      ) : !data.length ? (
        <Empty title="Brak pomiarów" />
      ) : (
        <>
          <Card>
            <h3 className="mb-2 text-sm font-semibold">Waga i obwody w czasie</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="2 6" stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="label" tick={CHART.axis} axisLine={CHART.axisLine} tickLine={false} />
                  <YAxis tick={CHART.axis} axisLine={false} tickLine={false} width={40} domain={['auto', 'auto']} />
                  <Tooltip {...tooltipStyle} />
                  <Legend />
                  <Line type="monotone" dataKey="weightKg" name="Waga (kg)" stroke={CHART.gold} strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="waistCm" name="Talia (cm)" stroke={CHART.coral} strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="bodyFatPercent" name="Tłuszcz (%)" stroke={CHART.sage} strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="py-1">Data</th>{FIELDS.map((f) => <th key={f.name}>{f.label}</th>)}<th /></tr>
              </thead>
              <tbody>
                {list.data!.map((m) => (
                  <tr key={m.id} className="border-t border-slate-200/70 dark:border-white/[0.06]">
                    <td className="py-1.5 font-medium">{formatDate(m.measuredOn)}</td>
                    {FIELDS.map((f) => <td key={f.name}>{m[f.name] ?? '–'}</td>)}
                    <td className="text-right">
                      {!readOnly && <button className="text-xs text-slate-400 hover:text-red-600" onClick={() => confirm('Usunąć pomiar?') && remove.mutate(m.id)}>Usuń</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  )
}
