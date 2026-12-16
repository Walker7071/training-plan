import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import AuthShell from '../components/AuthShell'
import { Button, ErrorBox, Field, Input } from '../components/ui'

export const DEMO_ACCOUNTS = [
  { label: 'Użytkownik', email: 'user@trainingplan.local', password: 'User1234!' },
  { label: 'Trener', email: 'trener@trainingplan.local', password: 'Trener123!' },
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
      title="Witaj ponownie"
      subtitle="Zaloguj się, aby wrócić do swoich planów."
      footer={
        <>
          Nie masz konta? <Link to="/register" className="font-medium text-blue-700 hover:underline dark:text-blue-300">Zarejestruj się</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="E-mail">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
        </Field>
        <Field label="Hasło">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </Field>
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">Nie pamiętam hasła</Link>
        </div>
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full !py-3" disabled={busy}>{busy ? "Logowanie…" : "Zaloguj się"}</Button>
      </form>
      {SHOW_DEMO && <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-white/10">
        <p className="eyebrow mb-3">Konta demo (środowisko deweloperskie)</p>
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
              {a.label}
            </button>
          ))}
        </div>
      </div>}
    </AuthShell>
  )
}
