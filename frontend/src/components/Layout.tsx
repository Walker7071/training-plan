import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ClipboardList,
  Dumbbell,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  CreditCard,
  Settings as SettingsIcon,
  WifiOff,
  MailWarning,
  Ruler,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { api } from '../api/client'
import type { Relation } from '../api/types'
import { ROLE } from '../lib/labels'
import { useOfflineQueue } from '../lib/offlineQueue'
import { cx } from './ui'
import { t } from '../i18n'
import LanguageSwitcher from '../i18n/LanguageSwitcher'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  badge?: number
}
interface NavGroup {
  title: string
  items: NavItem[]
}

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('tp.theme', dark ? 'dark' : 'light')
  }, [dark])
  return { dark, toggle: () => setDark((d) => !d) }
}

/** Brand mark: a barbell in a gold medallion. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-200 via-blue-400 to-blue-600 text-slate-950 shadow-gold"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Dumbbell style={{ width: size * 0.55, height: size * 0.55 }} strokeWidth={2.2} />
    </span>
  )
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-3">
      <LogoMark />
      <span className="leading-none">
        <span className="block font-display text-lg font-medium tracking-tight">Training Plan</span>
        <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">Atelier</span>
      </span>
    </span>
  )
}

function initials(name?: string) {
  return (name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

export default function Layout() {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const queue = useOfflineQueue()

  useEffect(() => setOpen(false), [location.pathname])

  const invitations = useQuery({
    queryKey: ['relations', 'invitations'],
    queryFn: async () => (await api.get<Relation[]>('/relations/invitations')).data,
    refetchInterval: 60_000,
  })

  const groups: NavGroup[] = [
    {
      title: t('Training'),
      items: [
        { to: '/', icon: LayoutDashboard, label: t('Dashboard') },
        { to: '/plans', icon: ClipboardList, label: t('My plans') },
        { to: '/exercises', icon: Dumbbell, label: t('Exercises') },
        { to: '/workouts', icon: NotebookPen, label: t('Log') },
      ],
    },
    {
      title: t('Progress'),
      items: [
        { to: '/progress', icon: TrendingUp, label: t('Progress') },
        { to: '/measurements', icon: Ruler, label: t('Measurements') },
        { to: '/my-trainer', icon: HeartHandshake, label: t('My trainer'), badge: invitations.data?.length },
      ],
    },
  ]
  if (hasRole('TRAINER', 'ADMIN'))
    groups.push({
      title: t('Trainer'),
      items: [
        { to: '/trainer', icon: GraduationCap, label: t('Clients') },
        { to: '/billing', icon: CreditCard, label: t('Plan & billing') },
      ],
    })
  if (hasRole('ADMIN'))
    groups.push({
      title: t('Administration'),
      items: [
        { to: '/admin', icon: ShieldCheck, label: t('Moderation') },
        { to: '/admin/users', icon: Users, label: t('Users') },
      ],
    })

  const nav = (
    <nav className="flex flex-col gap-6 px-4 pb-6">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="eyebrow mb-2 px-3 !text-[10px]">{g.title}</div>
          <div className="flex flex-col gap-0.5">
            {g.items.map((i) => (
              <NavLink
                key={i.to}
                to={i.to}
                end={i.to === '/' || i.to === '/admin'}
                className={({ isActive }) =>
                  cx(
                    'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-500/10 text-blue-800 dark:text-blue-200'
                      : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gradient-to-b from-blue-300 to-blue-500" />}
                    <i.icon className={cx('h-[18px] w-[18px] transition-colors', isActive ? 'text-blue-600 dark:text-blue-300' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300')} strokeWidth={1.8} />
                    <span className="flex-1">{i.label}</span>
                    {!!i.badge && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white">{i.badge}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )

  const userCard = (
    <div className="m-4 mt-auto flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/60 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-200 to-blue-500 font-display text-sm font-semibold text-slate-950">
        {initials(user?.displayName)}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-medium">{user?.displayName}</div>
        <div className="text-xs text-slate-500">{user && ROLE[user.role]}</div>
      </div>
      <NavLink to="/settings" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-900/5 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white" aria-label={t('Account & privacy')} title={t('Account & privacy')}>
        <SettingsIcon className="h-4 w-4" />
      </NavLink>
      <button
        onClick={async () => {
          await logout()
          navigate('/login')
        }}
        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-900/5 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
        aria-label={t('Sign out')}
        title={t('Sign out')}
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  )

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white/50 backdrop-blur-xl dark:border-white/[0.06] dark:bg-slate-950/40 lg:flex">
        <div className="px-6 pb-7 pt-7">
          <Wordmark />
        </div>
        {nav}
        {userCard}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 animate-fade bg-slate-950/60 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <aside className="flex h-full w-72 flex-col overflow-y-auto border-r border-white/10 bg-slate-50 dark:bg-slate-950" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pb-6 pt-6">
              <Wordmark />
              <button onClick={() => setOpen(false)} aria-label={t('Close menu')} className="rounded-lg p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {userCard}
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-4 py-3 backdrop-blur-xl dark:border-white/[0.06] dark:bg-slate-950/60 sm:px-8 lg:justify-end">
          <button className="rounded-xl p-2 text-slate-600 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden" aria-label="Menu" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 lg:hidden">
            <LogoMark size={28} />
          </div>
          <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <button
            onClick={theme.toggle}
            className="rounded-xl p-2.5 text-slate-500 transition-colors hover:bg-slate-900/5 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label={theme.dark ? t('Switch to light theme') : t('Switch to dark theme')}
            title={t('Theme')}
          >
            {theme.dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>
          </div>
        </header>
        {(!queue.online || queue.count > 0) && (
          <div role="status" className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-200 sm:px-8">
            <WifiOff className="h-4 w-4" />
            {queue.online
              ? t('Syncing: {count} locally saved changes are being sent to the server…', { count: queue.count })
              : t('You are offline.') + (queue.count ? ' ' + t('{count} change is waiting to be sent.|{count} changes are waiting to be sent.', { count: queue.count }) : t(' Saved workout sets will sync when you are back online.'))}
          </div>
        )}
        {user && user.emailVerified === false && location.pathname !== '/settings' && (
          <NavLink to="/settings" className="flex items-center gap-2 border-b border-blue-500/20 bg-blue-500/[0.07] px-4 py-2 text-xs text-slate-700 hover:bg-blue-500/10 dark:text-slate-200 sm:px-8">
            <MailWarning className="h-4 w-4 text-blue-500" />
            {t('Confirm your e-mail address – we sent you an activation link. Click to send it again.')}
          </NavLink>
        )}
        <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
