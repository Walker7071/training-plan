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
import { t } from '../i18n'

const optNum = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null || (typeof v === 'number' && Number.isNaN(v)) ? undefined : v),
    z.coerce.number().min(min, t('min {n}', { n: min })).max(max, t('max {n}', { n: max })).optional(),
  )

const makeSchema = () => z.object({
  measuredOn: z.string().min(1, t('Enter a date')),
  weightKg: optNum(20, 500),
  bodyFatPercent: optNum(1, 70),
  chestCm: optNum(20, 300),
  waistCm: optNum(20, 300),
  hipsCm: optNum(20, 300),
  bicepsCm: optNum(10, 100),
  thighCm: optNum(20, 150),
})
type Values = z.infer<ReturnType<typeof makeSchema>>
type FormValues = { measuredOn: string } & Partial<Record<keyof Omit<Values, 'measuredOn'>, string | number>>

const FIELDS: { name: keyof Omit<Values, 'measuredOn'>; label: string }[] = [
  { name: 'weightKg', label: 'Weight (kg)' },
  { name: 'bodyFatPercent', label: 'Body fat (%)' },
  { name: 'chestCm', label: 'Chest (cm)' },
  { name: 'waistCm', label: 'Waist (cm)' },
  { name: 'hipsCm', label: 'Hips (cm)' },
  { name: 'bicepsCm', label: 'Biceps (cm)' },
  { name: 'thighCm', label: 'Thigh (cm)' },
]

const today = () => new Date().toISOString().slice(0, 10)

/** Body measurements: a form (for yourself only), a chart and a table. */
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
  } = useForm<FormValues>({ resolver: zodResolver(makeSchema()) as unknown as Resolver<FormValues>, defaultValues: { measuredOn: today() } })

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
          <h3 className="mb-3 font-semibold">{t('New measurement')}</h3>
          <form onSubmit={handleSubmit((v) => add.mutate(v as Values))} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t('Date')} error={errors.measuredOn?.message}><Input type="date" {...register('measuredOn')} /></Field>
            {FIELDS.map((f) => (
              <Field key={f.name} label={t(f.label)} error={(errors as Record<string, { message?: string }>)[f.name]?.message}>
                <Input type="number" step="0.1" inputMode="decimal" {...register(f.name)} />
              </Field>
            ))}
            <div className="flex items-end"><Button type="submit" disabled={add.isPending} className="w-full">{t('Save measurement')}</Button></div>
          </form>
          {error && <div className="mt-3"><ErrorBox message={error} /></div>}
        </Card>
      )}

      {list.isLoading ? (
        <Spinner />
      ) : !data.length ? (
        <Empty title={t('No measurements yet')} />
      ) : (
        <>
          <Card>
            <h3 className="mb-2 text-sm font-semibold">{t('Weight and circumferences over time')}</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="2 6" stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="label" tick={CHART.axis} axisLine={CHART.axisLine} tickLine={false} />
                  <YAxis tick={CHART.axis} axisLine={false} tickLine={false} width={40} domain={['auto', 'auto']} />
                  <Tooltip {...tooltipStyle} />
                  <Legend />
                  <Line type="monotone" dataKey="weightKg" name={t('Weight (kg)')} stroke={CHART.gold} strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="waistCm" name={t('Waist (cm)')} stroke={CHART.coral} strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="bodyFatPercent" name={t('Fat (%)')} stroke={CHART.sage} strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="py-1">{t('Date')}</th>{FIELDS.map((f) => <th key={f.name}>{t(f.label)}</th>)}<th /></tr>
              </thead>
              <tbody>
                {list.data!.map((m) => (
                  <tr key={m.id} className="border-t border-slate-200/70 dark:border-white/[0.06]">
                    <td className="py-1.5 font-medium">{formatDate(m.measuredOn)}</td>
                    {FIELDS.map((f) => <td key={f.name}>{m[f.name] ?? '–'}</td>)}
                    <td className="text-right">
                      {!readOnly && <button className="text-xs text-slate-400 hover:text-red-600" onClick={() => confirm(t('Delete this measurement?')) && remove.mutate(m.id)}>{t('Delete')}</button>}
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
