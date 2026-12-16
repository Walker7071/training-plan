import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Exercise, ExerciseRequest, MuscleRole } from '../api/types'
import { CATEGORY, DIFFICULTY, EQUIPMENT, enumOptions } from '../lib/labels'
import { useAuth } from '../auth/AuthContext'
import BodyMap, { BodyLegend } from './body/BodyMap'
import { muscleName } from '../lib/muscles'
import { Button, ErrorBox, Field, Input, Modal, Select, Textarea } from './ui'
import { t } from '../i18n'

const makeSchema = () => z.object({
  name: z.string().trim().min(2, t('Enter a name (min. 2 characters)')).max(150),
  description: z.string().max(2000).optional(),
  instructions: z.string().max(4000).optional(),
  namePl: z.string().max(150).optional(),
  descriptionPl: z.string().max(2000).optional(),
  instructionsPl: z.string().max(4000).optional(),
  videoUrl: z.string().max(500).regex(/^(https?:\/\/\S+)?$/, t('Enter a valid address starting with http:// or https://')).optional(),
  equipment: z.enum(['BODYWEIGHT', 'BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'KETTLEBELL', 'BAND', 'OTHER']),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  category: z.enum(['STRENGTH', 'CARDIO', 'MOBILITY']),
})
type FormValues = z.infer<ReturnType<typeof makeSchema>>

/** Clicking a muscle on the figure cycles: none → primary → secondary → none. */
function nextRole(current: MuscleRole | undefined): MuscleRole | undefined {
  if (!current) return 'PRIMARY'
  if (current === 'PRIMARY') return 'SECONDARY'
  return undefined
}

export default function ExerciseFormModal({ exercise, onClose }: { exercise?: Exercise; onClose: () => void }) {
  const { hasRole } = useAuth()
  const qc = useQueryClient()
  const [roles, setRoles] = useState<Record<string, MuscleRole>>(() =>
    Object.fromEntries((exercise?.muscles ?? []).map((m) => [m.muscleCode, m.role])),
  )
  const [muscleError, setMuscleError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [removeImage, setRemoveImage] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(makeSchema()),
    defaultValues: {
      name: exercise?.nameEn ?? '',
      description: exercise?.descriptionEn ?? '',
      instructions: exercise?.instructionsEn ?? '',
      namePl: exercise?.namePl ?? '',
      descriptionPl: exercise?.descriptionPl ?? '',
      instructionsPl: exercise?.instructionsPl ?? '',
      videoUrl: exercise?.videoUrl ?? '',
      equipment: exercise?.equipment ?? 'BARBELL',
      difficulty: exercise?.difficulty ?? 'BEGINNER',
      category: exercise?.category ?? 'STRENGTH',
    },
  })

  const save = useMutation({
    mutationFn: async (body: ExerciseRequest) => {
      const saved = exercise ? (await api.put<Exercise>(`/exercises/${exercise.id}`, body)).data : (await api.post<Exercise>('/exercises', body)).data
      if (file) {
        const form = new FormData()
        form.append('file', file)
        return (await api.put<Exercise>(`/exercises/${saved.id}/image`, form, { headers: { 'Content-Type': 'multipart/form-data' } })).data
      }
      if (removeImage && exercise?.imageUrl) return (await api.delete<Exercise>(`/exercises/${saved.id}/image`)).data
      return saved
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exercises'] })
      qc.invalidateQueries({ queryKey: ['admin'] })
      onClose()
    },
  })

  const toggle = (code: string) =>
    setRoles((prev) => {
      const next = { ...prev }
      const r = nextRole(prev[code])
      if (r) next[code] = r
      else delete next[code]
      return next
    })

  const values = Object.fromEntries(Object.entries(roles).map(([c, r]) => [c, r === 'PRIMARY' ? 1 : 0.5]))

  const onSubmit = handleSubmit((f) => {
    const muscles = Object.entries(roles).map(([muscleCode, role]) => ({ muscleCode, role }))
    if (!muscles.some((m) => m.role === 'PRIMARY')) {
      setMuscleError(t('Select at least one primary muscle on the body model'))
      return
    }
    setMuscleError('')
    save.mutate({ ...f, description: f.description || undefined, instructions: f.instructions || undefined, namePl: f.namePl || undefined, descriptionPl: f.descriptionPl || undefined, instructionsPl: f.instructionsPl || undefined, videoUrl: f.videoUrl || undefined, muscles })
  })

  const isAdmin = hasRole('ADMIN')
  return (
    <Modal title={exercise ? t('Edit exercise') : isAdmin ? t('Add exercise') : t('Suggest an exercise')} onClose={onClose} wide>
      <form onSubmit={onSubmit} className="grid gap-5 md:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          <Field label={t('Name')} error={errors.name?.message}>
            <Input {...register('name')} autoFocus />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('Equipment')}>
              <Select {...register('equipment')}>
                {enumOptions(EQUIPMENT).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
            <Field label={t('Level')}>
              <Select {...register('difficulty')}>
                {enumOptions(DIFFICULTY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
            <Field label={t('Category')}>
              <Select {...register('category')}>
                {enumOptions(CATEGORY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t('Short description')} error={errors.description?.message}>
            <Textarea {...register('description')} />
          </Field>
          <Field label={t('How to perform')} error={errors.instructions?.message}>
            <Textarea {...register('instructions')} rows={4} />
          </Field>
          <details className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <summary className="cursor-pointer text-sm font-medium">{t('Polish translation (optional)')}</summary>
            <div className="mt-3 space-y-3">
              <Field label={t('Name (Polish)')} error={errors.namePl?.message}>
                <Input {...register('namePl')} />
              </Field>
              <Field label={t('Short description (Polish)')} error={errors.descriptionPl?.message}>
                <Textarea {...register('descriptionPl')} />
              </Field>
              <Field label={t('How to perform (Polish)')} error={errors.instructionsPl?.message}>
                <Textarea {...register('instructionsPl')} rows={3} />
              </Field>
            </div>
          </details>
          <Field label={t('Video tutorial (link, optional)')} error={errors.videoUrl?.message} hint={t('e.g. a YouTube video – it plays inside the app. Without a link, users get a tutorial search instead.')}>
            <Input {...register('videoUrl')} type="url" inputMode="url" placeholder="https://www.youtube.com/watch?v=…" />
          </Field>
          <Field label={t('Photo (optional, JPEG/PNG/WebP up to 3 MB)')} error={fileError}>
            <div className="flex items-center gap-3">
              {(file || (exercise?.imageUrl && !removeImage)) && (
                <img src={file ? URL.createObjectURL(file) : exercise!.imageUrl} alt={t('Photo preview')} className="h-14 w-14 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/10" />
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="min-w-0 flex-1 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900/5 file:px-3 file:py-2 file:text-xs file:font-medium dark:file:bg-white/10"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  if (f && f.size > 3 * 1024 * 1024) {
                    setFileError(t('The file is larger than 3 MB'))
                    setFile(null)
                    return
                  }
                  setFileError('')
                  setFile(f)
                  setRemoveImage(false)
                }}
              />
              {exercise?.imageUrl && !file && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setRemoveImage((v) => !v)}>{removeImage ? t('Undo removal') : t('Remove photo')}</Button>
              )}
            </div>
          </Field>
          {!isAdmin && !exercise && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {t('Your exercise will go to moderation. Until an administrator approves it, only you can see it.')}
            </p>
          )}
          {save.isError && <ErrorBox message={errorMessage(save.error)} />}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? t('Saving…') : t('Save')}</Button>
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">{t('Muscles – click on the body model')}</p>
          <p className="mb-2 text-xs text-slate-500">{t('Click cycles: primary → secondary → none.')}</p>
          <BodyMap values={values} onSelect={toggle} />
          <div className="mt-2"><BodyLegend /></div>
          {muscleError && <p className="mt-2 text-xs text-red-600">{muscleError}</p>}
          <ul className="mt-2 flex flex-wrap gap-1">
            {Object.entries(roles).map(([code, role]) => (
              <li key={code} className={`rounded-full px-2 py-0.5 text-xs ${role === 'PRIMARY' ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' : 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200'}`}>
                {muscleName(code)}
              </li>
            ))}
          </ul>
        </div>
      </form>
    </Modal>
  )
}
