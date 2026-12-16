import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, MailCheck, TriangleAlert } from 'lucide-react'
import { api, errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import AuthShell from '../components/AuthShell'
import { Button, ErrorBox, Field, Input, Spinner } from '../components/ui'

const linkCls = 'font-medium text-blue-700 hover:underline dark:text-blue-300'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Reset hasła"
      subtitle="Podaj adres e-mail konta – wyślemy link do ustawienia nowego hasła."
      footer={<Link to="/login" className={linkCls}>Wróć do logowania</Link>}
    >
      {sent ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-5 text-sm" role="status">
          <MailCheck className="mb-2 h-6 w-6 text-emerald-500" />
          Jeśli konto o adresie <strong>{email}</strong> istnieje, wysłaliśmy na nie wiadomość z linkiem (ważnym 1 godzinę).
          Sprawdź też folder ze spamem.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
          </Field>
          {error && <ErrorBox message={error} />}
          <Button type="submit" className="w-full !py-3" disabled={busy}>{busy ? 'Wysyłanie…' : 'Wyślij link'}</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return setError('Hasła muszą być takie same')
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/reset-password', { token, password })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Nowe hasło"
      subtitle="Ustaw hasło, którego nie używasz nigdzie indziej (min. 8 znaków)."
      footer={<Link to="/login" className={linkCls}>Wróć do logowania</Link>}
    >
      {!token ? (
        <ErrorBox message="Brak tokenu w linku. Poproś o nowy link do resetu hasła." />
      ) : done ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-5 text-sm" role="status">
          <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-500" />
          Hasło zostało zmienione, a wszystkie sesje wylogowane. <Link to="/login" className={linkCls}>Zaloguj się nowym hasłem</Link>.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nowe hasło">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" autoFocus />
          </Field>
          <Field label="Powtórz hasło">
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" />
          </Field>
          {error && <ErrorBox message={error} />}
          <Button type="submit" className="w-full !py-3" disabled={busy}>{busy ? 'Zapisywanie…' : 'Ustaw hasło'}</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { user, refreshUser } = useAuth()
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(token ? 'loading' : 'error')
  const [error, setError] = useState(token ? '' : 'Brak tokenu w linku.')

  useEffect(() => {
    if (!token) return
    let cancelled = false
    api
      .post('/auth/verify-email', { token })
      .then(async () => {
        if (cancelled) return
        setState('ok')
        if (user) await refreshUser().catch(() => undefined)
      })
      .catch((e) => {
        if (cancelled) return
        setError(errorMessage(e))
        setState('error')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  return (
    <AuthShell
      title="Potwierdzenie e-maila"
      subtitle="Sprawdzamy Twój link aktywacyjny."
      footer={<Link to={user ? '/' : '/login'} className={linkCls}>{user ? 'Przejdź do aplikacji' : 'Przejdź do logowania'}</Link>}
    >
      {state === 'loading' && <Spinner label="Potwierdzanie…" />}
      {state === 'ok' && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-5 text-sm" role="status">
          <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-500" />
          Adres e-mail został potwierdzony. Dziękujemy!
        </div>
      )}
      {state === 'error' && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/[0.07] p-5 text-sm" role="alert">
          <TriangleAlert className="mb-2 h-6 w-6 text-red-500" />
          {error} Zaloguj się i poproś o nowy link w ustawieniach konta.
        </div>
      )}
    </AuthShell>
  )
}
