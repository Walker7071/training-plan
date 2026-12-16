import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Plan, PlanSummary, Template } from '../api/types'
import { formatDate } from '../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, SectionTitle, Spinner, Textarea } from '../components/ui'

export default function Plans() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const plans = useQuery({ queryKey: ['plans'], queryFn: async () => (await api.get<PlanSummary[]>('/plans')).data })
  const templates = useQuery({ queryKey: ['templates'], queryFn: async () => (await api.get<Template[]>('/templates')).data })

  const create = useMutation({
    mutationFn: async () => (await api.post<Plan>('/plans', { name, description })).data,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ['plans'] })
      navigate(`/plans/${p.id}`)
    },
  })
  const fromTemplate = useMutation({
    mutationFn: async (key: string) => (await api.post<Plan>(`/plans/from-template/${key}`)).data,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ['plans'] })
      navigate(`/plans/${p.id}`)
    },
  })

  return (
    <>
      <PageHeader title="Moje plany" subtitle="Plany treningowe podzielone na dni" actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Nowy plan</Button>} />

      {plans.isLoading ? (
        <Spinner />
      ) : !plans.data?.length ? (
        <Empty title="Nie masz jeszcze żadnego planu">Utwórz własny plan od zera albo zacznij od gotowego szablonu poniżej.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plans.data.map((p) => (
            <Link key={p.id} to={`/plans/${p.id}`}>
              <Card interactive className="h-full">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-medium leading-tight tracking-tight">{p.name}</h3>
                  {p.shared && <Badge tone="green">udostępniony</Badge>}
                </div>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <Badge tone="blue">{p.dayCount} dni</Badge>
                  <Badge>{p.exerciseCount} ćwiczeń</Badge>
                  {p.createdByName && <Badge tone="amber">od trenera: {p.createdByName}</Badge>}
                </div>
                <div className="mt-2 text-xs text-slate-400">Zmieniono {formatDate(p.updatedAt)}</div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <SectionTitle>Gotowe szablony</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        {templates.data?.map((t) => (
          <Card key={t.key}>
            <h3 className="font-display text-xl font-medium tracking-tight">{t.name}</h3>
            <p className="mt-1 text-sm text-slate-500">{t.description}</p>
            <div className="mt-3 flex items-center justify-between">
              <Badge tone="blue">{t.days} dni</Badge>
              <Button size="sm" variant="secondary" disabled={fromTemplate.isPending} onClick={() => fromTemplate.mutate(t.key)}>Użyj szablonu</Button>
            </div>
          </Card>
        ))}
      </div>
      {fromTemplate.isError && <div className="mt-3"><ErrorBox message={errorMessage(fromTemplate.error)} /></div>}

      {creating && (
        <Modal title="Nowy plan treningowy" onClose={() => setCreating(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              create.mutate()
            }}
          >
            <Field label="Nazwa planu"><Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus /></Field>
            <Field label="Opis (opcjonalnie)"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
            {create.isError && <ErrorBox message={errorMessage(create.error)} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setCreating(false)}>Anuluj</Button>
              <Button type="submit" disabled={create.isPending || !name.trim()}>Utwórz</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
