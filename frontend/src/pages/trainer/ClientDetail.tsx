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
import { t } from '../../i18n'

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
  if (!client) return <ErrorBox message={t('Client not found, or the invitation has not been accepted.')} />

  return (
    <>
      <Link to="/trainer" className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft className="h-4 w-4" /> {t('Clients')}</Link>
      <PageHeader
        title={client.name}
        subtitle={client.email}
        actions={tab === 'plans' && <Button onClick={() => setCreating(true)}>{t('+ New plan for client')}</Button>}
      />
      <Tabs
        tabs={[
          { value: 'plans', label: t('Plans') },
          { value: 'workouts', label: t('Workouts') },
          { value: 'stats', label: t('Statistics') },
          { value: 'measurements', label: t('Measurements') },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'plans' &&
        (plans.isLoading ? <Spinner /> : !plans.data?.length ? (
          <Empty title={t('This client has no plans yet')}>{t('Create the first plan – it will appear for them right away.')}</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {plans.data.map((p) => (
              <Link key={p.id} to={`/plans/${p.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <h3 className="font-semibold">{p.name}</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone="blue">{p.dayCount} {t('days')}</Badge>
                    <Badge>{p.exerciseCount} {t('exercises')}</Badge>
                    {p.createdByName && <Badge tone="amber">{t('from:')} {p.createdByName}</Badge>}
                  </div>
                  <div className="mt-2 text-xs text-slate-400">{t('Updated')} {formatDate(p.updatedAt)}</div>
                </Card>
              </Link>
            ))}
          </div>
        ))}

      {tab === 'workouts' &&
        (workouts.isLoading ? <Spinner /> : !workouts.data?.content.length ? <Empty title={t('No workouts logged yet')} /> : <WorkoutList items={workouts.data.content} linkBase={null} />)}

      {tab === 'stats' && (
        <div className="space-y-4">
          <StatsPanels userId={id} />
          <ExerciseProgress userId={id} />
        </div>
      )}

      {tab === 'measurements' && <MeasurementsPanel userId={id} readOnly />}

      {creating && (
        <Modal title={t('New plan for: {name}', { name: client.name })} onClose={() => setCreating(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              create.mutate()
            }}
          >
            <Field label={t('Plan name')}><Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus /></Field>
            <Field label={t('Description (optional)')}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
            {create.isError && <ErrorBox message={errorMessage(create.error)} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setCreating(false)}>{t('Cancel')}</Button>
              <Button type="submit" disabled={create.isPending || !name.trim()}>{t('Create and edit')}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
