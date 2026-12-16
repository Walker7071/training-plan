import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../api/client'
import type { Exercise } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import ExerciseBrowser from '../components/ExerciseBrowser'
import ExerciseFormModal from '../components/ExerciseFormModal'
import { Button, ErrorBox, PageHeader } from '../components/ui'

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
        title="Baza ćwiczeń"
        subtitle="Wybierz ćwiczenie, aby zobaczyć na sylwetce, które mięśnie pracują."
        actions={<Button onClick={() => setEditing('new')}>{hasRole('ADMIN') ? '+ Dodaj ćwiczenie' : '+ Zaproponuj ćwiczenie'}</Button>}
      />
      {error && <div className="mb-3"><ErrorBox message={error} /></div>}
      <ExerciseBrowser
        actions={(ex) =>
          canEdit(ex) && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditing(ex)}>Edytuj</Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (confirm(`Usunąć ćwiczenie „${ex.name}”?`)) {
                    setError('')
                    remove.mutate(ex.id)
                  }
                }}
              >
                Usuń
              </Button>
            </>
          )
        }
      />
      {editing && <ExerciseFormModal exercise={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
