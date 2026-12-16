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
import { MUSCLE_NAMES } from './body/bodyData'
import { Button, ErrorBox, Field, Input, Modal, Select, Textarea } from './ui'

const schema = z.object({
  name: z.string().trim().min(2, 'Podaj nazwę (min. 2 znaki)').max(150),
  description: z.string().max(2000).optional(),
  instructions: z.string().max(4000).optional(),
  videoUrl: z.string().max(500).regex(/^(https?:\/\/\S+)?$/, "Podaj poprawny adres zaczynający się od http:// lub https://").optional(),
  equipment: z.enum(['BODYWEIGHT', 'BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'KETTLEBELL', 'BAND', 'OTHER']),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  category: z.enum(['STRENGTH', 'CARDIO', 'MOBILITY']),
})
type FormValues = z.infer<typeof schema>

/** Kliknięcie mięśnia na sylwetce przełącza: brak → główny → pomocniczy → brak. */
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
    resolver: zodResolver(schema),
    defaultValues: {
      name: exercise?.name ?? '',
      description: exercise?.description ?? '',
      instructions: exercise?.instructions ?? '',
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
      setMuscleError('Zaznacz na sylwetce co najmniej jeden mięsień główny')
      return
    }
    setMuscleError('')
    save.mutate({ ...f, description: f.description || undefined, instructions: f.instructions || undefined, videoUrl: f.videoUrl || undefined, muscles })
  })

  const isAdmin = hasRole('ADMIN')
  return (
    <Modal title={exercise ? 'Edytuj ćwiczenie' : isAdmin ? 'Dodaj ćwiczenie' : 'Zaproponuj ćwiczenie'} onClose={onClose} wide>
      <form onSubmit={onSubmit} className="grid gap-5 md:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          <Field label="Nazwa" error={errors.name?.message}>
            <Input {...register('name')} autoFocus />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Sprzęt">
              <Select {...register('equipment')}>
                {enumOptions(EQUIPMENT).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
            <Field label="Poziom">
              <Select {...register('difficulty')}>
                {enumOptions(DIFFICULTY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
            <Field label="Kategoria">
              <Select {...register('category')}>
                {enumOptions(CATEGORY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Krótki opis" error={errors.description?.message}>
            <Textarea {...register('description')} />
          </Field>
          <Field label="Instrukcja wykonania" error={errors.instructions?.message}>
            <Textarea {...register('instructions')} rows={4} />
          </Field>
          <Field label="Tutorial wideo (link, opcjonalnie)" error={errors.videoUrl?.message} hint="np. film z YouTube – będzie odtwarzany w aplikacji. Bez linku użytkownik dostanie wyszukiwanie instruktażu.">
            <Input {...register('videoUrl')} type="url" inputMode="url" placeholder="https://www.youtube.com/watch?v=…" />
          </Field>
          <Field label="Zdjęcie (opcjonalnie, JPEG/PNG/WebP do 3 MB)" error={fileError}>
            <div className="flex items-center gap-3">
              {(file || (exercise?.imageUrl && !removeImage)) && (
                <img src={file ? URL.createObjectURL(file) : exercise!.imageUrl} alt="Podgląd zdjęcia" className="h-14 w-14 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/10" />
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="min-w-0 flex-1 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900/5 file:px-3 file:py-2 file:text-xs file:font-medium dark:file:bg-white/10"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  if (f && f.size > 3 * 1024 * 1024) {
                    setFileError('Plik jest większy niż 3 MB')
                    setFile(null)
                    return
                  }
                  setFileError('')
                  setFile(f)
                  setRemoveImage(false)
                }}
              />
              {exercise?.imageUrl && !file && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setRemoveImage((v) => !v)}>{removeImage ? 'Cofnij usunięcie' : 'Usuń zdjęcie'}</Button>
              )}
            </div>
          </Field>
          {!isAdmin && !exercise && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Twoje ćwiczenie trafi do moderacji. Do czasu zatwierdzenia przez administratora widzisz je tylko Ty.
            </p>
          )}
          {save.isError && <ErrorBox message={errorMessage(save.error)} />}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={onClose}>Anuluj</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Zapisywanie…' : 'Zapisz'}</Button>
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">Mięśnie – klikaj na sylwetce</p>
          <p className="mb-2 text-xs text-slate-500">Kliknięcie: główny → pomocniczy → brak.</p>
          <BodyMap values={values} onSelect={toggle} />
          <div className="mt-2"><BodyLegend /></div>
          {muscleError && <p className="mt-2 text-xs text-red-600">{muscleError}</p>}
          <ul className="mt-2 flex flex-wrap gap-1">
            {Object.entries(roles).map(([code, role]) => (
              <li key={code} className={`rounded-full px-2 py-0.5 text-xs ${role === 'PRIMARY' ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' : 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200'}`}>
                {MUSCLE_NAMES[code]}
              </li>
            ))}
          </ul>
        </div>
      </form>
    </Modal>
  )
}
