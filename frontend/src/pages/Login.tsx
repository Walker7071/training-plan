import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import AuthShell from '../components/AuthShell'
import { Button, ErrorBox, Field, Input } from '../components/ui'
import { t } from '../i18n'

export const DEMO_ACCOUNTS = [
  { label: 'User', email: 'user@trainingplan.local', password: 'User1234!' },
  { label: 'Trainer', email: 'trainer@trainingplan.local', password: 'Trainer123!' },
  { label: 'Admin', email: 'admin@trainingplan.local', password: 'Admin123!' },
]

const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password)
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={t('Welcome back')}
      subtitle={t('Sign in to get back to your plans.')}
      footer={
        <>
          {t("Don't have an account?")} <Link to="/register" className="font-medium text-blue-700 hover:underline dark:text-blue-300">{t('Sign up')}</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="E-mail">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
        </Field>
        <Field label={t('Password')}>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </Field>
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">{t('Forgot password')}</Link>
        </div>
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full !py-3" disabled={busy}>{busy ? t('Signing in…') : t('Sign in')}</Button>
      </form>
      {SHOW_DEMO && <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-white/10">
        <p className="eyebrow mb-3">{t('Demo accounts (development environment)')}</p>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.email}
              type="button"
              onClick={() => {
                setEmail(a.email)
                setPassword(a.password)
              }}
              className="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-medium transition-colors hover:border-blue-400 hover:bg-blue-500/10 dark:border-white/10"
            >
              {t(a.label)}
            </button>
          ))}
        </div>
      </div>}
    </AuthShell>
  )
}
