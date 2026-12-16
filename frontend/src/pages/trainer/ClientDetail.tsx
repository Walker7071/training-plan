import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../../api/client'
import type { Page, Plan, PlanSummary, Relation, WorkoutSummary } from '../../api/types'
import { formatDate } from '../../lib/format'
import MeasurementsPanel from '../../components/MeasurementsPanel'
import StatsPanels from '../../components/StatsPanels'
import { ExerciseProgress } from '../Progress'
import { WorkoutList } from '../Workouts'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Spinner, Tabs, Textarea } from '../../components/ui'

type Tab = 'plans' | 'workouts' | 'stats' | 'measurements'

export default function ClientDetail() {
  const { clientId } = useParams()
  const id = Number(clientId)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>('plans')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const clients = useQuery({ queryKey: ['trainer', 'clients'], queryFn: async () => (await api.get<Relation[]>('/trainer/clients')).data })
  const client = clients.data?.find((c) => c.userId === id)

  const plans = useQuery({
    queryKey: ['trainer', 'client', id, 'plans'],
    queryFn: async () => (await api.get<PlanSummary[]>(`/trainer/clients/${id}/plans`)).data,
  })
  const workouts = useQuery({
    queryKey: ['trainer', 'client', id, 'workouts'],
    enabled: tab === 'workouts',
    queryFn: async () => (await api.get<Page<WorkoutSummary>>(`/trainer/clients/${id}/workouts`, { params: { size: 30 } })).data,
  })

  const create = useMutation({
    mutationFn: async () => (await api.post<Plan>(`/trainer/clients/${id}/plans`, { name, description })).data,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ['trainer', 'client', id, 'plans'] })
      navigate(`/plans/${p.id}`)
    },
  })

  if (clients.isLoading) return <Spinner />
  if (!client) return <ErrorBox message="Nie znaleziono podopiecznego lub zaproszenie nie zostało zaakceptowane." />

  return (
    <>
      <Link to="/trainer" className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft className="h-4 w-4" /> Podopieczni</Link>
      <PageHeader
        title={client.name}
        subtitle={client.email}
        actions={tab === 'plans' && <Button onClick={() => setCreating(true)}>+ Nowy plan dla podopiecznego</Button>}
      />
      <Tabs
        tabs={[
          { value: 'plans', label: 'Plany' },
          { value: 'workouts', label: 'Treningi' },
          { value: 'stats', label: 'Statystyki' },
          { value: 'measurements', label: 'Pomiary' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'plans' &&
        (plans.isLoading ? <Spinner /> : !plans.data?.length ? (
          <Empty title="Podopieczny nie ma jeszcze planów">Utwórz pierwszy plan – pojawi się u niego od razu.</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {plans.data.map((p) => (
              <Link key={p.id} to={`/plans/${p.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <h3 className="font-semibold">{p.name}</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone="blue">{p.dayCount} dni</Badge>
                    <Badge>{p.exerciseCount} ćwiczeń</Badge>
                    {p.createdByName && <Badge tone="amber">od: {p.createdByName}</Badge>}
                  </div>
                  <div className="mt-2 text-xs text-slate-400">Zmieniono {formatDate(p.updatedAt)}</div>
                </Card>
              </Link>
            ))}
          </div>
        ))}

      {tab === 'workouts' &&
        (workouts.isLoading ? <Spinner /> : !workouts.data?.content.length ? <Empty title="Brak zapisanych treningów" /> : <WorkoutList items={workouts.data.content} linkBase={null} />)}

      {tab === 'stats' && (
        <div className="space-y-4">
          <StatsPanels userId={id} />
          <ExerciseProgress userId={id} />
        </div>
      )}

      {tab === 'measurements' && <MeasurementsPanel userId={id} readOnly />}

      {creating && (
        <Modal title={`Nowy plan dla: ${client.name}`} onClose={() => setCreating(false)}>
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
              <Button type="submit" disabled={create.isPending || !name.trim()}>Utwórz i edytuj</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
