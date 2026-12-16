import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, MailCheck, TriangleAlert } from 'lucide-react'
import { api, errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import AuthShell from '../components/AuthShell'
import { Button, ErrorBox, Field, Input, Spinner } from '../components/ui'
import { t } from '../i18n'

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
      title={t('Password reset')}
      subtitle={t("Enter your account's e-mail address – we will send you a link to set a new password.")}
      footer={<Link to="/login" className={linkCls}>{t('Back to sign in')}</Link>}
    >
      {sent ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-5 text-sm" role="status">
          <MailCheck className="mb-2 h-6 w-6 text-emerald-500" />
          {t('If an account with the address')} <strong>{email}</strong> {t('exists, we sent a message with a link (valid for 1 hour). Check your spam folder too.')}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
          </Field>
          {error && <ErrorBox message={error} />}
          <Button type="submit" className="w-full !py-3" disabled={busy}>{busy ? t('Sending…') : t('Send link')}</Button>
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
    if (password !== confirm) return setError(t('Passwords must match'))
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
      title={t('New password')}
      subtitle={t("Choose a password you don't use anywhere else (min. 8 characters).")}
      footer={<Link to="/login" className={linkCls}>{t('Back to sign in')}</Link>}
    >
      {!token ? (
        <ErrorBox message={t('The link has no token. Request a new password reset link.')} />
      ) : done ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-5 text-sm" role="status">
          <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-500" />
          {t('Your password was changed and all sessions were signed out.')} <Link to="/login" className={linkCls}>{t('Sign in with the new password')}</Link>.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('New password')}>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" autoFocus />
          </Field>
          <Field label={t('Repeat password')}>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" />
          </Field>
          {error && <ErrorBox message={error} />}
          <Button type="submit" className="w-full !py-3" disabled={busy}>{busy ? t('Saving…') : t('Set password')}</Button>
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
  const [error, setError] = useState(token ? '' : t('The link has no token.'))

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
      title={t('E-mail confirmation')}
      subtitle={t('We are checking your activation link.')}
      footer={<Link to={user ? '/' : '/login'} className={linkCls}>{user ? t('Go to the app') : t('Go to sign in')}</Link>}
    >
      {state === 'loading' && <Spinner label={t('Confirming…')} />}
      {state === 'ok' && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-5 text-sm" role="status">
          <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-500" />
          {t('Your e-mail address has been confirmed. Thank you!')}
        </div>
      )}
      {state === 'error' && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/[0.07] p-5 text-sm" role="alert">
          <TriangleAlert className="mb-2 h-6 w-6 text-red-500" />
          {error} {t('Sign in and request a new link in your account settings.')}
        </div>
      )}
    </AuthShell>
  )
}
