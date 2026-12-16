import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../../api/client'
import type { AdminStats, Exercise, Page } from '../../api/types'
import BodyMap, { BodyLegend, muscleValues } from '../../components/body/BodyMap'
import { Badge, Button, Card, Empty, ErrorBox, Modal, PageHeader, Spinner, StatTile, Textarea } from '../../components/ui'
import { CATEGORY, DIFFICULTY, EQUIPMENT } from '../../lib/labels'
import { t } from '../../i18n'

export default function AdminModeration() {
  const qc = useQueryClient()
  const [rejecting, setRejecting] = useState<Exercise | null>(null)
  const [reason, setReason] = useState('')

  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: async () => (await api.get<AdminStats>('/admin/stats')).data })
  const pending = useQuery({
    queryKey: ['admin', 'pending'],
    queryFn: async () => (await api.get<Page<Exercise>>('/admin/exercises/pending')).data,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin'] })
    qc.invalidateQueries({ queryKey: ['exercises'] })
  }
  const approve = useMutation({ mutationFn: async (id: number) => api.post(`/admin/exercises/${id}/approve`), onSuccess: refresh })
  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => api.post(`/admin/exercises/${id}/reject`, { reason }),
    onSuccess: () => {
      setRejecting(null)
      setReason('')
      refresh()
    },
  })

  return (
    <>
      <PageHeader
        title={t('Admin panel')}
        subtitle={t('Moderation of submitted exercises and system overview')}
        actions={
          <>
            <Link to="/exercises"><Button variant="secondary">{t('Manage exercise library')}</Button></Link>
            <Link to="/admin/users"><Button variant="secondary">{t('Users')}</Button></Link>
          </>
        }
      />
      {stats.data && (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
          <StatTile label={t('Users')} value={stats.data.users} />
          <StatTile label={t('Trainers')} value={stats.data.trainers} />
          <StatTile label={t('Exercises')} value={stats.data.exercises} />
          <StatTile label={t('Pending')} value={stats.data.pendingExercises} />
          <StatTile label={t('Plans')} value={stats.data.plans} />
          <StatTile label={t('Workouts')} value={stats.data.workouts} />
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold">{t('Exercises awaiting approval')}</h2>
      {pending.isLoading ? <Spinner /> : !pending.data?.content.length ? (
        <Empty title={t('Everything is moderated')} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {pending.data.content.map((ex) => (
            <li key={ex.id}>
              <Card className="flex gap-4">
                <div className="w-36 shrink-0">
                  <BodyMap values={muscleValues(ex.muscles)} maxWidth={85} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-tight">{ex.name}</h3>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <Badge tone="blue">{EQUIPMENT[ex.equipment]}</Badge>
                    <Badge>{DIFFICULTY[ex.difficulty]}</Badge>
                    <Badge>{CATEGORY[ex.category]}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {t('Primary:')} {ex.muscles.filter((m) => m.role === 'PRIMARY').map((m) => m.muscleName).join(', ')}
                    {ex.muscles.some((m) => m.role === 'SECONDARY') && <> {t('· secondary:')} {ex.muscles.filter((m) => m.role === 'SECONDARY').map((m) => m.muscleName).join(', ')}</>}
                  </p>
                  {ex.description && <p className="mt-1 text-sm">{ex.description}</p>}
                  {ex.createdByName && <p className="mt-1 text-xs text-slate-400">{t('Submitted by:')} {ex.createdByName}</p>}
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" onClick={() => approve.mutate(ex.id)} disabled={approve.isPending}>{t('Approve')}</Button>
                    <Button size="sm" variant="secondary" onClick={() => setRejecting(ex)}>{t('Decline')}</Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2"><BodyLegend /></div>
      {approve.isError && <div className="mt-3"><ErrorBox message={errorMessage(approve.error)} /></div>}

      {rejecting && (
        <Modal title={t('Decline: {name}', { name: rejecting.name })} onClose={() => setRejecting(null)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              reject.mutate({ id: rejecting.id, reason })
            }}
          >
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('Rejection reason (the author will see it)')} maxLength={500} autoFocus />
            {reject.isError && <ErrorBox message={errorMessage(reject.error)} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRejecting(null)}>{t('Cancel')}</Button>
              <Button type="submit" variant="danger" disabled={reject.isPending}>{t('Decline exercise')}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
