import type { ApprovalStatus, Difficulty, Equipment, ExerciseCategory, Role } from '../api/types'

export const EQUIPMENT: Record<Equipment, string> = {
  BODYWEIGHT: 'Masa ciała',
  BARBELL: 'Sztanga',
  DUMBBELL: 'Hantle',
  MACHINE: 'Maszyna',
  CABLE: 'Wyciąg',
  KETTLEBELL: 'Kettlebell',
  BAND: 'Guma',
  OTHER: 'Inne',
}
export const DIFFICULTY: Record<Difficulty, string> = {
  BEGINNER: 'Początkujący',
  INTERMEDIATE: 'Średni',
  ADVANCED: 'Zaawansowany',
}
export const CATEGORY: Record<ExerciseCategory, string> = {
  STRENGTH: 'Siłowe',
  CARDIO: 'Cardio',
  MOBILITY: 'Mobilność',
}
export const STATUS: Record<ApprovalStatus, string> = {
  PENDING: 'Oczekuje na akceptację',
  APPROVED: 'Zatwierdzone',
  REJECTED: 'Odrzucone',
}
export const ROLE: Record<Role, string> = { USER: 'Użytkownik', TRAINER: 'Trener', ADMIN: 'Administrator' }

export function enumOptions<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}
