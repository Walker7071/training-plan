export type Role = 'USER' | 'TRAINER' | 'ADMIN'
export type Equipment = 'BODYWEIGHT' | 'BARBELL' | 'DUMBBELL' | 'MACHINE' | 'CABLE' | 'KETTLEBELL' | 'BAND' | 'OTHER'
export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type ExerciseCategory = 'STRENGTH' | 'CARDIO' | 'MOBILITY'
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type MuscleRole = 'PRIMARY' | 'SECONDARY'
export type InvitationStatus = 'PENDING' | 'ACTIVE' | 'DECLINED'

export interface User {
  id: number
  email: string
  displayName: string
  role: Role
  enabled: boolean
  emailVerified?: boolean
}
export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: User
}
export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}
export interface Muscle {
  id: number
  code: string
  namePl: string
  nameEn: string
  region: string
}
export interface ExerciseMuscle {
  muscleCode: string
  muscleName: string
  role: MuscleRole
}
export interface Exercise {
  id: number
  /** Localized for the current language. */
  name: string
  description?: string
  instructions?: string
  /** Raw stored texts: default (English) and Polish – used by the admin form. */
  nameEn: string
  descriptionEn?: string
  instructionsEn?: string
  namePl?: string
  descriptionPl?: string
  instructionsPl?: string
  videoUrl?: string
  imageUrl?: string
  equipment: Equipment
  difficulty: Difficulty
  category: ExerciseCategory
  status: ApprovalStatus
  rejectionReason?: string
  createdById?: number
  createdByName?: string
  muscles: ExerciseMuscle[]
}
export interface ExerciseRequest {
  name: string
  description?: string
  instructions?: string
  namePl?: string
  descriptionPl?: string
  instructionsPl?: string
  videoUrl?: string
  equipment: Equipment
  difficulty: Difficulty
  category: ExerciseCategory
  muscles: { muscleCode: string; role: MuscleRole }[]
}

export interface DayExercise {
  id: number
  exerciseId: number
  exerciseName: string
  videoUrl?: string
  muscles: ExerciseMuscle[]
  position: number
  sets: number
  repsMin: number
  repsMax: number
  restSeconds?: number
  targetWeight?: number
  targetRpe?: number
  supersetGroup?: number
  notes?: string
}
export interface Day {
  id: number
  name: string
  position: number
  notes?: string
  exercises: DayExercise[]
}
export interface PlanSummary {
  id: number
  name: string
  description?: string
  dayCount: number
  exerciseCount: number
  ownerId: number
  ownerName: string
  createdByName?: string
  shared: boolean
  updatedAt: string
}
export interface Plan {
  id: number
  name: string
  description?: string
  ownerId: number
  ownerName: string
  createdByName?: string
  shareToken?: string
  createdAt: string
  updatedAt: string
  days: Day[]
}
export interface DayExerciseRequest {
  exerciseId: number
  sets: number
  repsMin: number
  repsMax: number
  restSeconds?: number | null
  targetWeight?: number | null
  targetRpe?: number | null
  supersetGroup?: number | null
  notes?: string | null
}
export interface DayRequest {
  name: string
  notes?: string | null
  exercises?: DayExerciseRequest[]
}
export interface Template {
  key: string
  name: string
  description: string
  days: number
}
export interface Insight {
  level: 'info' | 'warning' | 'success'
  message: string
}
export interface MuscleVolume {
  total: Record<string, number>
  perDay: Record<string, Record<string, number>>
  insights: Insight[]
}

export interface WorkoutSet {
  id?: number
  exerciseId: number
  exerciseName: string
  videoUrl?: string
  exercisePosition: number
  setNumber: number
  plannedReps?: number | null
  reps?: number | null
  weight?: number | null
  rpe?: number | null
  completed: boolean
}
export interface Workout {
  id: number
  planId?: number
  planName?: string
  dayName?: string
  startedAt: string
  finishedAt?: string
  notes?: string
  sets: WorkoutSet[]
  totalVolume: number
  completedSets: number
}
export interface WorkoutSummary {
  id: number
  planName?: string
  dayName?: string
  startedAt: string
  finishedAt?: string
  exerciseCount: number
  completedSets: number
  totalVolume: number
}
export interface WeeklyPoint {
  weekStart: string
  workouts: number
  volume: number
}
export interface RecordItem {
  exerciseId: number
  exerciseName: string
  maxWeight: number
  estOneRm: number
  date: string
}
export interface Overview {
  workoutsThisWeek: number
  workoutsTotal: number
  volumeLast30Days: number
  currentStreakWeeks: number
  weekly: WeeklyPoint[]
  muscleVolume30d: Record<string, number>
  records: RecordItem[]
}
export interface ExercisePoint {
  date: string
  maxWeight: number
  estOneRm: number
  volume: number
  sets: number
}
export interface Measurement {
  id: number
  measuredOn: string
  weightKg?: number
  bodyFatPercent?: number
  chestCm?: number
  waistCm?: number
  hipsCm?: number
  bicepsCm?: number
  thighCm?: number
}
export interface Relation {
  id: number
  userId: number
  name: string
  email: string
  status: InvitationStatus
  createdAt: string
}
export interface AdminStats {
  users: number
  trainers: number
  exercises: number
  pendingExercises: number
  plans: number
  workouts: number
}
