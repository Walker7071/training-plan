import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Plan, PlanSummary, Template } from '../api/types'
import { formatDate } from '../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, SectionTitle, Spinner, Textarea } from '../components/ui'
import { t } from '../i18n'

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
      <PageHeader title={t('My plans')} subtitle={t('Training plans split into days')} actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> {t('New plan')}</Button>} />

      {plans.isLoading ? (
        <Spinner />
      ) : !plans.data?.length ? (
        <Empty title={t("You don't have any plans yet")}>{t('Create your own plan from scratch or start from a ready-made template below.')}</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plans.data.map((p) => (
            <Link key={p.id} to={`/plans/${p.id}`}>
              <Card interactive className="h-full">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-medium leading-tight tracking-tight">{p.name}</h3>
                  {p.shared && <Badge tone="green">{t('shared')}</Badge>}
                </div>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <Badge tone="blue">{p.dayCount} {t('days')}</Badge>
                  <Badge>{p.exerciseCount} {t('exercises')}</Badge>
                  {p.createdByName && <Badge tone="amber">{t('from trainer:')} {p.createdByName}</Badge>}
                </div>
                <div className="mt-2 text-xs text-slate-400">{t('Updated')} {formatDate(p.updatedAt)}</div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <SectionTitle>{t('Ready-made templates')}</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        {templates.data?.map((tpl) => (
          <Card key={tpl.key}>
            <h3 className="font-display text-xl font-medium tracking-tight">{tpl.name}</h3>
            <p className="mt-1 text-sm text-slate-500">{tpl.description}</p>
            <div className="mt-3 flex items-center justify-between">
              <Badge tone="blue">{tpl.days} {t('days')}</Badge>
              <Button size="sm" variant="secondary" disabled={fromTemplate.isPending} onClick={() => fromTemplate.mutate(tpl.key)}>{t('Use template')}</Button>
            </div>
          </Card>
        ))}
      </div>
      {fromTemplate.isError && <div className="mt-3"><ErrorBox message={errorMessage(fromTemplate.error)} /></div>}

      {creating && (
        <Modal title={t('New training plan')} onClose={() => setCreating(false)}>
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
              <Button type="submit" disabled={create.isPending || !name.trim()}>{t('Create')}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
