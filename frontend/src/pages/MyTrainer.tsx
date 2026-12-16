import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Relation } from '../api/types'
import { formatDate } from '../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner } from '../components/ui'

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
      <PageHeader title="Mój trener" subtitle="Trener widzi Twoje plany, dziennik i pomiary oraz może układać dla Ciebie plany." />

      <h2 className="mb-2 font-semibold">Zaproszenia</h2>
      {invitations.isLoading ? <Spinner /> : !invitations.data?.length ? (
        <p className="mb-6 text-sm text-slate-500">Brak oczekujących zaproszeń.</p>
      ) : (
        <ul className="mb-6 space-y-2">
          {invitations.data.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-slate-500">{r.email} · zaproszenie z {formatDate(r.createdAt)}</div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => respond.mutate({ id: r.id, accept: true })} disabled={respond.isPending}>Akceptuj</Button>
                  <Button size="sm" variant="secondary" onClick={() => respond.mutate({ id: r.id, accept: false })} disabled={respond.isPending}>Odrzuć</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {respond.isError && <ErrorBox message={errorMessage(respond.error)} />}

      <h2 className="mb-2 font-semibold">Moi trenerzy</h2>
      {trainers.isLoading ? <Spinner /> : !trainers.data?.length ? (
        <Empty title="Nie masz przypisanego trenera">Trener może zaprosić Cię po adresie e-mail, z którego się zarejestrowałeś.</Empty>
      ) : (
        <ul className="space-y-2">
          {trainers.data.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{r.name} <Badge tone="green">aktywny</Badge></div>
                  <div className="text-xs text-slate-500">{r.email} · od {formatDate(r.createdAt)}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => confirm(`Zakończyć współpracę z ${r.name}? Trener straci dostęp do Twoich danych.`) && remove.mutate(r.id)}>
                  Zakończ współpracę
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
