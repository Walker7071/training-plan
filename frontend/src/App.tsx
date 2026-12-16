import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Suspense, lazy, type ReactElement } from 'react'
import { useAuth } from './auth/AuthContext'
import type { Role } from './api/types'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Register from './pages/Register'
import { ForgotPassword, ResetPassword, VerifyEmail } from './pages/PasswordPages'
import { Privacy, Terms } from './pages/Legal'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Exercises = lazy(() => import('./pages/Exercises'))
const Plans = lazy(() => import('./pages/Plans'))
const PlanEditor = lazy(() => import('./pages/PlanEditor'))
const PublicPlan = lazy(() => import('./pages/PublicPlan'))
const Workouts = lazy(() => import('./pages/Workouts'))
const WorkoutSession = lazy(() => import('./pages/WorkoutSession'))
const Progress = lazy(() => import('./pages/Progress'))
const Measurements = lazy(() => import('./pages/Measurements'))
const MyTrainer = lazy(() => import('./pages/MyTrainer'))
const TrainerClients = lazy(() => import('./pages/trainer/TrainerClients'))
const ClientDetail = lazy(() => import('./pages/trainer/ClientDetail'))
const AdminModeration = lazy(() => import('./pages/admin/AdminModeration'))
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'))
const Settings = lazy(() => import('./pages/Settings'))
const Billing = lazy(() => import('./pages/trainer/Billing'))

function Protected({ children, roles }: { children: ReactElement; roles?: Role[] }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/p/:token" element={<PublicPlan />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="plans" element={<Plans />} />
        <Route path="plans/:id" element={<PlanEditor />} />
        <Route path="exercises" element={<Exercises />} />
        <Route path="workouts" element={<Workouts />} />
        <Route path="workouts/:id" element={<WorkoutSession />} />
        <Route path="progress" element={<Progress />} />
        <Route path="measurements" element={<Measurements />} />
        <Route path="my-trainer" element={<MyTrainer />} />
        <Route path="settings" element={<Settings />} />
        <Route
          path="billing"
          element={
            <Protected roles={['TRAINER', 'ADMIN']}>
              <Billing />
            </Protected>
          }
        />
        <Route
          path="trainer"
          element={
            <Protected roles={['TRAINER', 'ADMIN']}>
              <TrainerClients />
            </Protected>
          }
        />
        <Route
          path="trainer/clients/:clientId"
          element={
            <Protected roles={['TRAINER', 'ADMIN']}>
              <ClientDetail />
            </Protected>
          }
        />
        <Route
          path="admin"
          element={
            <Protected roles={['ADMIN']}>
              <AdminModeration />
            </Protected>
          }
        />
        <Route
          path="admin/users"
          element={
            <Protected roles={['ADMIN']}>
              <AdminUsers />
            </Protected>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
