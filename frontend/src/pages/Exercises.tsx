import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Exercise } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import ExerciseBrowser from '../components/ExerciseBrowser'
import ExerciseFormModal from '../components/ExerciseFormModal'
import { Button, ErrorBox, PageHeader } from '../components/ui'
import { t } from '../i18n'

export default function Exercises() {
  const { user, hasRole } = useAuth()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  const [error, setError] = useState('')

  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/exercises/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exercises'] }),
    onError: (e) => setError(errorMessage(e)),
  })

  const canEdit = (ex: Exercise) => hasRole('ADMIN') || (ex.createdById === user?.id && ex.status !== 'APPROVED')

  return (
    <>
      <PageHeader
        title={t('Exercise library')}
        subtitle={t('Pick an exercise to see which muscles work on the body model.')}
        actions={<Button onClick={() => setEditing('new')}>{hasRole('ADMIN') ? t('+ Add exercise') : t('+ Suggest an exercise')}</Button>}
      />
      {error && <div className="mb-3"><ErrorBox message={error} /></div>}
      <ExerciseBrowser
        actions={(ex) =>
          canEdit(ex) && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditing(ex)}>{t('Edit')}</Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (confirm(t('Delete the exercise “{name}”?', { name: ex.name }))) {
                    setError('')
                    remove.mutate(ex.id)
                  }
                }}
              >
                {t('Delete')}
              </Button>
            </>
          )
        }
      />
      {editing && <ExerciseFormModal exercise={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
