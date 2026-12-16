import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { api, downloadFile, errorMessage } from '../api/client'
import type { Plan } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import BodyMap, { BodyLegend, muscleValues } from '../components/body/BodyMap'
import { Badge, Button, Card, ErrorBox, Spinner } from '../components/ui'
import { formatReps } from '../lib/format'
import { t } from '../i18n'
import LanguageSwitcher from '../i18n/LanguageSwitcher'

/** Public, read-only view of a plan shared by link. */
export default function PublicPlan() {
  const { token } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [hover, setHover] = useState<Record<string, number> | null>(null)

  const q = useQuery({ queryKey: ['public-plan', token], queryFn: async () => (await axios.get<Plan>(`/api/public/plans/${token}`)).data })
  const clone = useMutation({
    mutationFn: async () => (await api.post<Plan>(`/plans/clone/${token}`)).data,
    onSuccess: (p) => navigate(`/plans/${p.id}`),
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <div className="mx-auto max-w-lg p-6"><ErrorBox message={t('This plan does not exist or the link has been disabled.')} /></div>
  const plan = q.data

  const all: Record<string, number> = {}
  plan.days.forEach((d) =>
    d.exercises.forEach((e) =>
      e.muscles.forEach((m) => {
        all[m.muscleCode] = (all[m.muscleCode] ?? 0) + e.sets * (m.role === 'PRIMARY' ? 1 : 0.5)
      }),
    ),
  )

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft className="h-4 w-4" /> Training Plan</Link>
          <h1 className="mt-1 text-2xl font-bold">{plan.name}</h1>
          {plan.description && <p className="text-sm text-slate-500">{plan.description}</p>}
          <p className="mt-1 text-xs text-slate-400">{t('Author:')} {plan.ownerName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher />
          {(['pdf', 'docx', 'txt'] as const).map((f) => (
            <Button key={f} variant="secondary" onClick={() => downloadFile(`/public/plans/${token}/export?format=${f}`, false)} className="uppercase">{f}</Button>
          ))}
          {user ? (
            <Button onClick={() => clone.mutate()} disabled={clone.isPending}>{t('Copy to my plans')}</Button>
          ) : (
            <Link to="/login" state={{ from: `/p/${token}` }}><Button>{t('Sign in to copy')}</Button></Link>
          )}
        </div>
      </div>
      {clone.isError && <div className="mb-3"><ErrorBox message={errorMessage(clone.error)} /></div>}

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          {plan.days.map((d) => (
            <Card key={d.id}>
              <h2 className="mb-1 font-semibold">{t('Day')} {d.position + 1} – {d.name}</h2>
              {d.notes && <p className="mb-2 text-sm italic text-slate-500">{d.notes}</p>}
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {d.exercises.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2" onMouseEnter={() => setHover(muscleValues(e.muscles))} onMouseLeave={() => setHover(null)}>
                    <div>
                      <div className="font-medium">{e.exerciseName}</div>
                      <div className="text-xs text-slate-500">{e.muscles.filter((m) => m.role === 'PRIMARY').map((m) => m.muscleName).join(' · ')}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <Badge tone="blue">{e.sets} × {formatReps(e.repsMin, e.repsMax)}</Badge>
                      {e.restSeconds != null && <Badge>{e.restSeconds} s</Badge>}
                    </div>
                  </li>
                ))}
                {!d.exercises.length && <li className="py-2 text-sm text-slate-500">{t('No exercises')}</li>}
              </ul>
            </Card>
          ))}
        </div>
        <Card className="lg:sticky lg:top-4 lg:self-start">
          {hover ? <BodyMap values={hover} /> : <BodyMap values={all} mode="heat" />}
          <div className="mt-2"><BodyLegend mode={hover ? 'role' : 'heat'} /></div>
          <p className="mt-2 text-center text-xs text-slate-500">{hover ? t('Muscles of the selected exercise') : t('Muscle load across the whole plan')}</p>
        </Card>
      </div>
    </div>
  )
}
