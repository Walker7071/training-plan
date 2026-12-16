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

interface AccessLog {
  id: number
  at: string
  actor?: string
  action: string
  detail?: string
}

const ACTION_LABEL: Record<string, string> = {
  DATA_ACCESS: 'Wgląd w dane',
  DATA_EXPORT: 'Eksport danych',
  PASSWORD_RESET: 'Reset hasła',
  PASSWORD_CHANGED: 'Zmiana hasła',
  ACCOUNT_LOCKED: 'Blokada konta po nieudanych logowaniach',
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
          <strong>Potwierdź adres e-mail.</strong> Wysłaliśmy link na {user.email}.
          {resend.isSuccess && <span className="ml-1 text-emerald-600">Wysłano ponownie.</span>}
          {resend.isError && <span className="ml-1 text-red-600">{errorMessage(resend.error)}</span>}
        </div>
        <Button size="sm" variant="secondary" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>Wyślij ponownie</Button>
        <Button size="sm" variant="ghost" onClick={() => void refreshUser()}>Już potwierdziłem(-am)</Button>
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
      adoptSession(res) // pozostałe sesje zostały wylogowane, ta dostaje nowe tokeny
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
      <SectionTitle>Hasło</SectionTitle>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Obecne hasło"><Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" /></Field>
        <Field label="Nowe hasło (min. 8 znaków)"><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
        <div className="sm:col-span-2">
          {change.isError && <div className="mb-3"><ErrorBox message={errorMessage(change.error)} /></div>}
          {done && <p className="mb-3 text-sm text-emerald-600" role="status">Hasło zmienione. Pozostałe urządzenia zostały wylogowane.</p>}
          <Button type="submit" variant="secondary" disabled={change.isPending}><KeyRound className="h-4 w-4" /> Zmień hasło</Button>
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
      <SectionTitle>Powiadomienia push</SectionTitle>
      <p className="mb-3 text-sm text-slate-500">Dostaniesz powiadomienie na to urządzenie o zaproszeniu od trenera lub o decyzji podopiecznego.</p>
      {!supported ? (
        <p className="text-sm text-slate-500">Ta przeglądarka nie obsługuje powiadomień push.</p>
      ) : (
        <Button variant={enabled ? 'secondary' : 'primary'} disabled={enabled === null} onClick={toggle}>
          <Bell className="h-4 w-4" /> {enabled ? 'Wyłącz powiadomienia' : 'Włącz powiadomienia'}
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
      <SectionTitle>Twoje dane i prywatność</SectionTitle>
      <p className="mb-3 text-sm text-slate-500">
        Pobierz kopię wszystkich swoich danych (plany, treningi, pomiary) w formacie JSON. Poniżej widzisz, kto i kiedy przeglądał Twoje dane.
      </p>
      <Button variant="secondary" disabled={exp.isPending} onClick={() => exp.mutate()}><Download className="h-4 w-4" /> {exp.isPending ? 'Przygotowuję…' : 'Pobierz moje dane'}</Button>
      {exp.isError && <div className="mt-3"><ErrorBox message={errorMessage(exp.error)} /></div>}

      <h3 className="eyebrow mb-2 mt-6 flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" /> Dziennik dostępu do Twoich danych</h3>
      {log.isLoading ? (
        <Spinner />
      ) : log.isError ? (
        <ErrorBox message={errorMessage(log.error)} />
      ) : !log.data?.content.length ? (
        <Empty title="Nikt poza Tobą nie przeglądał Twoich danych" />
      ) : (
        <>
          <ul className="divide-y divide-slate-200/70 text-sm dark:divide-white/[0.06]">
            {log.data.content.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span><strong>{e.actor ?? 'System'}</strong> · {ACTION_LABEL[e.action] ?? e.action}{e.detail && <span className="ml-2 font-mono text-xs text-slate-500">{e.detail}</span>}</span>
                <time className="text-xs text-slate-500">{formatDateTime(e.at)}</time>
              </li>
            ))}
          </ul>
          {log.data.totalPages > 1 && (
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Nowsze</Button>
              <span>{page + 1} / {log.data.totalPages}</span>
              <Button size="sm" variant="ghost" disabled={page + 1 >= log.data.totalPages} onClick={() => setPage((p) => p + 1)}>Starsze</Button>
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
      <SectionTitle>Usuń konto</SectionTitle>
      <p className="mb-3 text-sm text-slate-500">Trwale kasuje konto wraz z planami, treningami, pomiarami i relacjami z trenerami. Tej operacji nie można cofnąć.</p>
      <Button variant="danger" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /> Usuń moje konto</Button>
      {open && (
        <Modal title="Potwierdź usunięcie konta" onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              del.mutate()
            }}
            className="space-y-4"
          >
            <p className="text-sm">Wpisz hasło, aby bezpowrotnie usunąć konto i wszystkie powiązane dane.</p>
            <Field label="Hasło"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus autoComplete="current-password" /></Field>
            {del.isError && <ErrorBox message={errorMessage(del.error)} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Anuluj</Button>
              <Button type="submit" variant="danger" disabled={del.isPending || !password}>Usuń na stałe</Button>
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
      <PageHeader title="Konto i prywatność" subtitle={user?.email} />
      <VerifyBanner />
      <PasswordCard />
      <PushCard />
      <DataCard />
      <DeleteCard />
    </div>
  )
}
