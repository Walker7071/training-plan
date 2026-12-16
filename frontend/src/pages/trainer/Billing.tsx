import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Crown, ExternalLink } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, StatTile } from '../../components/ui'
import { formatDate } from '../../lib/format'

interface BillingInfo {
  enabled: boolean
  plan: 'FREE' | 'PRO'
  status: string
  clientLimit?: number
  usedSlots: number
  currentPeriodEnd?: string
}

export default function Billing() {
  const [params] = useSearchParams()
  const info = useQuery({ queryKey: ['billing'], queryFn: async () => (await api.get<BillingInfo>('/billing')).data })
  const go = useMutation({
    mutationFn: async (kind: 'checkout' | 'portal') => (await api.post<{ url: string }>(`/billing/${kind}`)).data.url,
    onSuccess: (url) => {
      window.location.href = url
    },
  })

  if (info.isLoading) return <Spinner />
  if (info.isError) return <ErrorBox message={errorMessage(info.error)} />
  const b = info.data!
  const status = params.get('status')

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Plan i rozliczenia" subtitle="Limity podopiecznych i subskrypcja trenera." />
      {status === 'success' && (
        <Card className="border-emerald-500/40 !bg-emerald-500/[0.06]">
          Dziękujemy! Płatność została przekazana – plan PRO włączy się, gdy operator potwierdzi subskrypcję (zwykle w ciągu kilkunastu sekund). Odśwież stronę, jeśli nic się nie zmieni.
        </Card>
      )}
      {status === 'cancelled' && <Card>Płatność została anulowana – plan nie uległ zmianie.</Card>}

      {!b.enabled ? (
        <Card>
          <p className="text-sm text-slate-500">Płatności nie są włączone na tym serwerze – nie obowiązują żadne limity podopiecznych.</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile label="Plan" value={<span className="flex items-center gap-2">{b.plan === 'PRO' && <Crown className="h-5 w-5 text-blue-400" />}{b.plan}</span>} />
            <StatTile label="Podopieczni i zaproszenia" value={b.clientLimit ? `${b.usedSlots} / ${b.clientLimit}` : `${b.usedSlots} · bez limitu`} />
            <StatTile label="Subskrypcja" value={<Badge tone={b.plan === 'PRO' ? 'green' : 'slate'}>{b.status}</Badge>} hint={b.currentPeriodEnd ? `do ${formatDate(b.currentPeriodEnd)}` : undefined} />
          </div>
          <Card>
            {b.plan === 'PRO' ? (
              <>
                <p className="mb-3 text-sm text-slate-500">Zarządzaj metodą płatności, fakturami i anulowaniem w portalu operatora płatności.</p>
                <Button variant="secondary" disabled={go.isPending} onClick={() => go.mutate('portal')}><ExternalLink className="h-4 w-4" /> Zarządzaj subskrypcją</Button>
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-slate-500">Plan PRO usuwa limit podopiecznych. Płatność obsługuje Stripe – dane karty nigdy nie trafiają na nasz serwer.</p>
                <Button disabled={go.isPending} onClick={() => go.mutate('checkout')}><Crown className="h-4 w-4" /> Przejdź na PRO</Button>
              </>
            )}
            {go.isError && <div className="mt-3"><ErrorBox message={errorMessage(go.error)} /></div>}
          </Card>
        </>
      )}
    </div>
  )
}
