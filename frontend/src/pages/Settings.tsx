import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bell, Download, KeyRound, MailWarning, ShieldCheck, Trash2 } from 'lucide-react'
import { api, downloadFile, errorMessage } from '../api/client'
import type { AuthResponse, Page } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, SectionTitle, Spinner } from '../components/ui'
import { formatDateTime } from '../lib/format'
import { usePublicConfig } from '../lib/config'
import { currentPushSubscription, disablePush, enablePush, pushSupported } from '../lib/push'
import { t } from '../i18n'

interface AccessLog {
  id: number
  at: string
  actor?: string
  action: string
  detail?: string
}

const ACTION_LABEL: Record<string, string> = {
  DATA_ACCESS: 'Data viewed',
  DATA_EXPORT: 'Data export',
  PASSWORD_RESET: 'Password reset',
  PASSWORD_CHANGED: 'Password change',
  ACCOUNT_LOCKED: 'Account locked after failed sign-ins',
}

function VerifyBanner() {
  const { user, refreshUser } = useAuth()
  const resend = useMutation({ mutationFn: async () => api.post('/auth/resend-verification') })
  if (!user || user.emailVerified !== false) return null
  return (
    <Card className="border-amber-500/40 !bg-amber-500/[0.06]">
      <div className="flex flex-wrap items-center gap-3">
        <MailWarning className="h-5 w-5 text-amber-500" />
        <div className="min-w-0 flex-1 text-sm">
          <strong>{t('Confirm your e-mail address.')}</strong> {t('We sent a link to')} {user.email}.
          {resend.isSuccess && <span className="ml-1 text-emerald-600">{t('Sent again.')}</span>}
          {resend.isError && <span className="ml-1 text-red-600">{errorMessage(resend.error)}</span>}
        </div>
        <Button size="sm" variant="secondary" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>{t('Send again')}</Button>
        <Button size="sm" variant="ghost" onClick={() => void refreshUser()}>{t("I've already confirmed")}</Button>
      </div>
    </Card>
  )
}

function PasswordCard() {
  const { adoptSession } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [done, setDone] = useState(false)
  const change = useMutation({
    mutationFn: async () => (await api.post<AuthResponse>('/auth/change-password', { currentPassword: current, newPassword: next })).data,
    onSuccess: (res) => {
      adoptSession(res) // the other sessions were signed out, this one gets new tokens
      setCurrent('')
      setNext('')
      setDone(true)
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setDone(false)
    change.mutate()
  }
  return (
    <Card>
      <SectionTitle>{t('Password')}</SectionTitle>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Current password')}><Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" /></Field>
        <Field label={t('New password (min. 8 characters)')}><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
        <div className="sm:col-span-2">
          {change.isError && <div className="mb-3"><ErrorBox message={errorMessage(change.error)} /></div>}
          {done && <p className="mb-3 text-sm text-emerald-600" role="status">{t('Password changed. Your other devices were signed out.')}</p>}
          <Button type="submit" variant="secondary" disabled={change.isPending}><KeyRound className="h-4 w-4" /> {t('Change password')}</Button>
        </div>
      </form>
    </Card>
  )
}

function PushCard() {
  const cfg = usePublicConfig()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    currentPushSubscription().then((s) => setEnabled(!!s)).catch(() => setEnabled(false))
  }, [])
  if (!cfg.data?.pushEnabled) return null
  const supported = pushSupported()
  const toggle = async () => {
    setError('')
    try {
      if (enabled) await disablePush()
      else await enablePush(cfg.data!.vapidPublicKey!)
      setEnabled(!enabled)
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e))
    }
  }
  return (
    <Card>
      <SectionTitle>{t('Push notifications')}</SectionTitle>
      <p className="mb-3 text-sm text-slate-500">{t('You will get a notification on this device about a trainer invitation or a client decision.')}</p>
      {!supported ? (
        <p className="text-sm text-slate-500">{t('This browser does not support push notifications.')}</p>
      ) : (
        <Button variant={enabled ? 'secondary' : 'primary'} disabled={enabled === null} onClick={toggle}>
          <Bell className="h-4 w-4" /> {enabled ? t('Turn notifications off') : t('Turn notifications on')}
        </Button>
      )}
      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
    </Card>
  )
}

function DataCard() {
  const [page, setPage] = useState(0)
  const log = useQuery({
    queryKey: ['access-log', page],
    queryFn: async () => (await api.get<Page<AccessLog>>('/account/access-log', { params: { page, size: 10 } })).data,
  })
  const exp = useMutation({ mutationFn: async () => downloadFile('/account/export') })
  return (
    <Card>
      <SectionTitle>{t('Your data and privacy')}</SectionTitle>
      <p className="mb-3 text-sm text-slate-500">
        {t('Download a copy of all your data (plans, workouts, measurements) as JSON. Below you can see who viewed your data and when.')}
      </p>
      <Button variant="secondary" disabled={exp.isPending} onClick={() => exp.mutate()}><Download className="h-4 w-4" /> {exp.isPending ? t('Preparing…') : t('Download my data')}</Button>
      {exp.isError && <div className="mt-3"><ErrorBox message={errorMessage(exp.error)} /></div>}

      <h3 className="eyebrow mb-2 mt-6 flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" /> {t('Access log for your data')}</h3>
      {log.isLoading ? (
        <Spinner />
      ) : log.isError ? (
        <ErrorBox message={errorMessage(log.error)} />
      ) : !log.data?.content.length ? (
        <Empty title={t('Nobody but you has viewed your data')} />
      ) : (
        <>
          <ul className="divide-y divide-slate-200/70 text-sm dark:divide-white/[0.06]">
            {log.data.content.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span><strong>{e.actor ?? 'System'}</strong> · {ACTION_LABEL[e.action] ? t(ACTION_LABEL[e.action]) : e.action}{e.detail && <span className="ml-2 font-mono text-xs text-slate-500">{e.detail}</span>}</span>
                <time className="text-xs text-slate-500">{formatDateTime(e.at)}</time>
              </li>
            ))}
          </ul>
          {log.data.totalPages > 1 && (
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>{t('Newer')}</Button>
              <span>{page + 1} / {log.data.totalPages}</span>
              <Button size="sm" variant="ghost" disabled={page + 1 >= log.data.totalPages} onClick={() => setPage((p) => p + 1)}>{t('Older')}</Button>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function DeleteCard() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const del = useMutation({
    mutationFn: async () => api.post('/account/delete', { password }),
    onSuccess: async () => {
      await logout()
      navigate('/login', { replace: true })
    },
  })
  return (
    <Card className="border-red-500/30">
      <SectionTitle>{t('Delete account')}</SectionTitle>
      <p className="mb-3 text-sm text-slate-500">{t('Permanently deletes your account together with plans, workouts, measurements and trainer relationships. This cannot be undone.')}</p>
      <Button variant="danger" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /> {t('Delete my account')}</Button>
      {open && (
        <Modal title={t('Confirm account deletion')} onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              del.mutate()
            }}
            className="space-y-4"
          >
            <p className="text-sm">{t('Enter your password to permanently delete the account and all related data.')}</p>
            <Field label={t('Password')}><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus autoComplete="current-password" /></Field>
            {del.isError && <ErrorBox message={errorMessage(del.error)} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t('Cancel')}</Button>
              <Button type="submit" variant="danger" disabled={del.isPending || !password}>{t('Delete permanently')}</Button>
            </div>
          </form>
        </Modal>
      )}
    </Card>
  )
}

export default function Settings() {
  const { user } = useAuth()
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title={t('Account & privacy')} subtitle={user?.email} />
      <VerifyBanner />
      <PasswordCard />
      <PushCard />
      <DataCard />
      <DeleteCard />
    </div>
  )
}
