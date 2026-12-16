import { lazyLabels } from '../i18n'
import type { ApprovalStatus, Difficulty, Equipment, ExerciseCategory, Role } from '../api/types'

export const EQUIPMENT: Record<Equipment, string> = lazyLabels({
  BODYWEIGHT: 'Body weight',
  BARBELL: 'Barbell',
  DUMBBELL: 'Dumbbell',
  MACHINE: 'Machine',
  CABLE: 'Cable',
  KETTLEBELL: 'Kettlebell',
  BAND: 'Band',
  OTHER: 'Other',
})
export const DIFFICULTY: Record<Difficulty, string> = lazyLabels({
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
})
export const CATEGORY: Record<ExerciseCategory, string> = lazyLabels({
  STRENGTH: 'Strength',
  CARDIO: 'Cardio',
  MOBILITY: 'Mobility',
})
export const STATUS: Record<ApprovalStatus, string> = lazyLabels({
  PENDING: 'Awaiting approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
})
export const ROLE: Record<Role, string> = lazyLabels({ USER: 'User', TRAINER: 'Trainer', ADMIN: 'Administrator' })

export function enumOptions<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}
