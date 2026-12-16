import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Relation } from '../api/types'
import { formatDate } from '../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { t } from '../i18n'

export default function MyTrainer() {
  const qc = useQueryClient()
  const invitations = useQuery({ queryKey: ['relations', 'invitations'], queryFn: async () => (await api.get<Relation[]>('/relations/invitations')).data })
  const trainers = useQuery({ queryKey: ['relations', 'trainers'], queryFn: async () => (await api.get<Relation[]>('/relations/trainers')).data })

  const refresh = () => qc.invalidateQueries({ queryKey: ['relations'] })
  const respond = useMutation({
    mutationFn: async ({ id, accept }: { id: number; accept: boolean }) => (await api.post<Relation>(`/relations/${id}/respond`, { accept })).data,
    onSuccess: () => {
      refresh()
      qc.invalidateQueries({ queryKey: ['plans'] })
    },
  })
  const remove = useMutation({ mutationFn: async (id: number) => api.delete(`/relations/${id}`), onSuccess: refresh })

  return (
    <>
      <PageHeader title={t('My trainer')} subtitle={t('Your trainer can see your plans, log and measurements and can build plans for you.')} />

      <h2 className="mb-2 font-semibold">{t('Invitations')}</h2>
      {invitations.isLoading ? <Spinner /> : !invitations.data?.length ? (
        <p className="mb-6 text-sm text-slate-500">{t('No pending invitations.')}</p>
      ) : (
        <ul className="mb-6 space-y-2">
          {invitations.data.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-slate-500">{r.email} {t('· invited on')} {formatDate(r.createdAt)}</div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => respond.mutate({ id: r.id, accept: true })} disabled={respond.isPending}>{t('Accept')}</Button>
                  <Button size="sm" variant="secondary" onClick={() => respond.mutate({ id: r.id, accept: false })} disabled={respond.isPending}>{t('Decline')}</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {respond.isError && <ErrorBox message={errorMessage(respond.error)} />}

      <h2 className="mb-2 font-semibold">{t('My trainers')}</h2>
      {trainers.isLoading ? <Spinner /> : !trainers.data?.length ? (
        <Empty title={t('You have no trainer yet')}>{t('A trainer can invite you using the e-mail address you registered with.')}</Empty>
      ) : (
        <ul className="space-y-2">
          {trainers.data.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{r.name} <Badge tone="green">{t('active')}</Badge></div>
                  <div className="text-xs text-slate-500">{r.email} {t('· since')} {formatDate(r.createdAt)}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => confirm(t('End cooperation with {name}? The trainer will lose access to your data.', { name: r.name })) && remove.mutate(r.id)}>
                  {t('End cooperation')}
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
