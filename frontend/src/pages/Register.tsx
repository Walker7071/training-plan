import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import AuthShell from '../components/AuthShell'
import { Button, ErrorBox, Field, Input } from '../components/ui'
import { t } from '../i18n'

const makeSchema = () =>
  z
  .object({
    displayName: z.string().trim().min(2, t('Enter a name or nickname')).max(100),
    email: z.string().trim().email(t('Invalid e-mail address')),
    password: z.string().min(8, t('The password must have at least 8 characters')).max(72),
    confirm: z.string(),
    trainer: z.boolean(),
    acceptTerms: z.boolean().refine((v) => v, t('You must accept the terms and the privacy policy')),
  })
  .refine((d) => d.password === d.confirm, { path: ['confirm'], message: t('Passwords must match') })
type Values = z.infer<ReturnType<typeof makeSchema>>

export default function Register() {
  const { register: signUp } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(makeSchema()), defaultValues: { trainer: false, acceptTerms: false } })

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
      title={t('Create account')}
      subtitle={t('A few seconds and you can build your first plan.')}
      footer={
        <>
          {t('Already have an account?')} <Link to="/login" className="font-medium text-blue-700 hover:underline dark:text-blue-300">{t('Sign in')}</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label={t('Name or nickname')} error={errors.displayName?.message}><Input {...register("displayName")} autoFocus /></Field>
        <Field label="E-mail" error={errors.email?.message}><Input type="email" {...register("email")} autoComplete="email" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Password')} error={errors.password?.message}><Input type="password" {...register("password")} autoComplete="new-password" /></Field>
          <Field label={t('Repeat password')} error={errors.confirm?.message}><Input type="password" {...register("confirm")} autoComplete="new-password" /></Field>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3.5 text-sm transition-colors hover:border-blue-400/60 dark:border-white/10">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-blue-500)]" {...register("trainer")} />
          <span>{t('I am a trainer – I want to coach clients and build plans for them')}</span>
        </label>
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-blue-500)]" {...register('acceptTerms')} />
            <span>
              {t('I accept the')} <Link to="/terms" target="_blank" className="font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-300">{t('terms of service')}</Link> {t('and the')}{' '}
              <Link to="/privacy" target="_blank" className="font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-300">{t('privacy policy')}</Link>
            </span>
          </label>
          {errors.acceptTerms && <p className="mt-1 text-xs text-red-600">{errors.acceptTerms.message}</p>}
        </div>
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full !py-3" disabled={isSubmitting}>{isSubmitting ? t('Creating account…') : t('Sign up')}</Button>
      </form>
    </AuthShell>
  )
}
