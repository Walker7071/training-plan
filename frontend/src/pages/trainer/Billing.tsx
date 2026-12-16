import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Crown, ExternalLink } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, StatTile } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { t } from '../../i18n'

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
      <PageHeader title={t('Plan & billing')} subtitle={t('Client limits and trainer subscription.')} />
      {status === 'success' && (
        <Card className="border-emerald-500/40 !bg-emerald-500/[0.06]">
          {t('Thank you! Your payment was submitted – the PRO plan switches on once the payment provider confirms the subscription (usually within seconds). Refresh the page if nothing changes.')}
        </Card>
      )}
      {status === 'cancelled' && <Card>{t('The payment was cancelled – your plan has not changed.')}</Card>}

      {!b.enabled ? (
        <Card>
          <p className="text-sm text-slate-500">{t('Payments are not enabled on this server – there are no client limits.')}</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile label="Plan" value={<span className="flex items-center gap-2">{b.plan === 'PRO' && <Crown className="h-5 w-5 text-blue-400" />}{b.plan}</span>} />
            <StatTile label={t('Clients and invitations')} value={b.clientLimit ? `${b.usedSlots} / ${b.clientLimit}` : t('{n} · no limit', { n: b.usedSlots })} />
            <StatTile label={t('Subscription')} value={<Badge tone={b.plan === 'PRO' ? 'green' : 'slate'}>{b.status}</Badge>} hint={b.currentPeriodEnd ? t('until {date}', { date: formatDate(b.currentPeriodEnd) }) : undefined} />
          </div>
          <Card>
            {b.plan === 'PRO' ? (
              <>
                <p className="mb-3 text-sm text-slate-500">{t("Manage your payment method, invoices and cancellation in the payment provider's portal.")}</p>
                <Button variant="secondary" disabled={go.isPending} onClick={() => go.mutate('portal')}><ExternalLink className="h-4 w-4" /> {t('Manage subscription')}</Button>
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-slate-500">{t('The PRO plan removes the client limit. Payments are handled by Stripe – card details never reach our server.')}</p>
                <Button disabled={go.isPending} onClick={() => go.mutate('checkout')}><Crown className="h-4 w-4" /> {t('Upgrade to PRO')}</Button>
              </>
            )}
            {go.isError && <div className="mt-3"><ErrorBox message={errorMessage(go.error)} /></div>}
          </Card>
        </>
      )}
    </div>
  )
}
