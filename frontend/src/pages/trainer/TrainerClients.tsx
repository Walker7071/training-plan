import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../../api/client'
import type { Relation } from '../../api/types'
import { formatDate } from '../../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Spinner } from '../../components/ui'

export default function TrainerClients() {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const clients = useQuery({ queryKey: ['trainer', 'clients'], queryFn: async () => (await api.get<Relation[]>('/trainer/clients')).data })

  const invite = useMutation({
    mutationFn: async () => (await api.post<Relation>('/trainer/clients/invite', { email })).data,
    onSuccess: () => {
      setEmail('')
      qc.invalidateQueries({ queryKey: ['trainer', 'clients'] })
    },
  })
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/relations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trainer', 'clients'] }),
  })

  return (
    <>
      <PageHeader title="Podopieczni" subtitle="Zapraszaj klientów, układaj im plany i śledź ich postępy" />
      <Card className="mb-5">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            invite.mutate()
          }}
        >
          <label className="block min-w-[16rem] flex-1">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Zaproś podopiecznego (e-mail konta w aplikacji)</span>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="klient@example.com" required />
          </label>
          <Button type="submit" disabled={invite.isPending}>Wyślij zaproszenie</Button>
        </form>
        {invite.isError && <div className="mt-3"><ErrorBox message={errorMessage(invite.error)} /></div>}
        {invite.isSuccess && <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">Zaproszenie wysłane – podopieczny musi je zaakceptować w zakładce „Mój trener”.</p>}
      </Card>

      {clients.isLoading ? <Spinner /> : !clients.data?.length ? (
        <Empty title="Nie masz jeszcze podopiecznych" />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {clients.data.map((c) => (
            <li key={c.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{c.name}</div>
                    <div className="truncate text-xs text-slate-500">{c.email}</div>
                  </div>
                  {c.status === 'ACTIVE' ? <Badge tone="green">aktywny</Badge> : <Badge tone="amber">oczekuje</Badge>}
                </div>
                <div className="mt-1 text-xs text-slate-400">od {formatDate(c.createdAt)}</div>
                <div className="mt-3 flex gap-2">
                  {c.status === 'ACTIVE' && <Link to={`/trainer/clients/${c.userId}`}><Button size="sm">Otwórz</Button></Link>}
                  <Button size="sm" variant="ghost" onClick={() => confirm(c.status === 'ACTIVE' ? `Zakończyć współpracę z ${c.name}?` : 'Wycofać zaproszenie?') && remove.mutate(c.id)}>
                    {c.status === 'ACTIVE' ? 'Zakończ' : 'Wycofaj'}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
