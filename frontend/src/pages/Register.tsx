import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import AuthShell from '../components/AuthShell'
import { Button, ErrorBox, Field, Input } from '../components/ui'

const schema = z
  .object({
    displayName: z.string().trim().min(2, 'Podaj imię lub pseudonim').max(100),
    email: z.string().trim().email('Niepoprawny adres e-mail'),
    password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(72),
    confirm: z.string(),
    trainer: z.boolean(),
    acceptTerms: z.boolean().refine((v) => v, 'Wymagana akceptacja regulaminu i polityki prywatności'),
  })
  .refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Hasła muszą być takie same' })
type Values = z.infer<typeof schema>

export default function Register() {
  const { register: signUp } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { trainer: false, acceptTerms: false } })

  const onSubmit = handleSubmit(async (v) => {
    setError('')
    try {
      await signUp({ email: v.email, password: v.password, displayName: v.displayName, trainer: v.trainer, acceptTerms: v.acceptTerms })
      navigate('/', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <AuthShell
      title="Załóż konto"
      subtitle="Kilka sekund i możesz układać pierwszy plan."
      footer={
        <>
          Masz już konto? <Link to="/login" className="font-medium text-blue-700 hover:underline dark:text-blue-300">Zaloguj się</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Imię lub pseudonim" error={errors.displayName?.message}><Input {...register("displayName")} autoFocus /></Field>
        <Field label="E-mail" error={errors.email?.message}><Input type="email" {...register("email")} autoComplete="email" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Hasło" error={errors.password?.message}><Input type="password" {...register("password")} autoComplete="new-password" /></Field>
          <Field label="Powtórz hasło" error={errors.confirm?.message}><Input type="password" {...register("confirm")} autoComplete="new-password" /></Field>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3.5 text-sm transition-colors hover:border-blue-400/60 dark:border-white/10">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-blue-500)]" {...register("trainer")} />
          <span>Jestem trenerem – chcę prowadzić podopiecznych i układać im plany</span>
        </label>
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-blue-500)]" {...register('acceptTerms')} />
            <span>
              Akceptuję <Link to="/terms" target="_blank" className="font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-300">regulamin</Link> oraz{' '}
              <Link to="/privacy" target="_blank" className="font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-300">politykę prywatności</Link>
            </span>
          </label>
          {errors.acceptTerms && <p className="mt-1 text-xs text-red-600">{errors.acceptTerms.message}</p>}
        </div>
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full !py-3" disabled={isSubmitting}>{isSubmitting ? "Tworzenie konta…" : "Zarejestruj się"}</Button>
      </form>
    </AuthShell>
  )
}
