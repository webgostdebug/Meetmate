import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, Moon, Sun, Download, House, Users, Map as MapIcon, Compass, Ticket, CalendarDays, Bell, CircleUser, MoreHorizontal } from 'lucide-react'
import Logo from '../components/Logo'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const nav = [
  { to: '/app', label: 'Home', Icon: House, end: true },
  { to: '/app/groups', label: 'Groups', Icon: Users },
  { to: '/app/map', label: 'Map', Icon: MapIcon },
  { to: '/app/discover', label: 'Discover', Icon: Compass },
  { to: '/app/outings', label: 'Outings', Icon: Ticket },
  { to: '/app/calendar', label: 'Calendar', Icon: CalendarDays },
  { to: '/app/notifications', label: 'Notifications', Icon: Bell },
  { to: '/app/profile', label: 'Profile', Icon: CircleUser },
]

const sideClass = ({ isActive }) =>
  `relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
    isActive
      ? 'bg-[var(--primary-soft)] font-semibold text-[var(--primary)] before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r before:bg-[var(--primary)]'
      : 'text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
  }`

export default function AppLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [unread, setUnread] = useState(0)
  const [notificationError, setNotificationError] = useState('')
  const [nightOut, setNightOut] = useState(() => localStorage.getItem('meetmate_theme') === 'night')
  const [installPrompt, setInstallPrompt] = useState(null)
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = nightOut ? 'night' : 'light'
    localStorage.setItem('meetmate_theme', nightOut ? 'night' : 'light')
  }, [nightOut])

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setInstallPrompt(e) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  useEffect(() => {
    const refresh = () => api.get('/notifications')
      .then(({ data }) => { setUnread(data.notifications.filter((item) => !item.isRead).length); setNotificationError('') })
      .catch(() => setNotificationError('Could not load notification count.'))
    refresh()
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('meetmate:notifications-updated', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('meetmate:notifications-updated', refresh)
    }
  }, [location.pathname])

  const mobileNav = nav.filter((n) => ['Home', 'Groups', 'Map', 'Outings'].includes(n.label))
  const moreNav = nav.filter((n) => ['Discover', 'Calendar', 'Notifications', 'Profile'].includes(n.label))

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-[var(--line)] bg-[var(--surface-2)] p-4 lg:flex">
        <div className="px-2 py-2"><Logo to="/app" /></div>
        <nav className="mt-6 flex flex-col gap-1" aria-label="Main navigation">
          {nav.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={sideClass}>
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-3 py-2 font-display text-sm italic text-[var(--ink-muted)]">
          Less chatting. More meeting.
        </p>
      </aside>

      <header className="sticky top-0 z-[500] flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 sm:px-6">
        <div className="lg:hidden"><Logo to="/app" /></div>
        <form className="relative hidden max-w-sm flex-1 sm:block" onSubmit={(event) => { event.preventDefault(); navigate(`/app/groups?search=${encodeURIComponent(search)}`) }}>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" strokeWidth={1.75} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search groups..." className="input pl-10" aria-label="Search groups" />
        </form>
        <div className="ml-auto flex items-center gap-2">
          {notificationError && <span className="hidden text-xs font-medium text-[var(--danger)] sm:inline" role="status">{notificationError}</span>}
          {installPrompt && (
            <button
              type="button"
              onClick={async () => { await installPrompt.prompt(); setInstallPrompt(null) }}
              className="btn-secondary hidden py-2 text-xs sm:inline-flex"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} /> Install
            </button>
          )}
          <button
            type="button"
            onClick={() => setNightOut((n) => !n)}
            aria-label={nightOut ? 'Switch to light theme' : 'Switch to Night Out dark theme'}
            title={nightOut ? 'Light Mode' : 'Night Out Mode'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] transition hover:bg-[var(--surface-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            {nightOut ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
          </button>
          <Link
            to="/app/notifications"
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] transition hover:bg-[var(--surface-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
            {unread > 0 && (
              <span className="radar-dot absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-[#1C1917]">
                {unread}
              </span>
            )}
          </Link>
          <Link to="/app/profile" aria-label="Profile" className="inline-flex h-11 w-11 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">
            <Avatar name={user.name} size="sm" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
        <div key={location.pathname} className="animate-pop">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-[500] grid grid-cols-5 border-t border-[var(--line)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {mobileNav.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `flex min-h-[52px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition ${isActive ? 'font-semibold text-[var(--primary)]' : 'text-[var(--ink-muted)]'}`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium text-[var(--ink-muted)]"
        >
          <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.75} />
          <span>More</span>
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <div className="grid grid-cols-2 gap-2">
          {moreNav.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMoreOpen(false)}
              className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--primary)]"
            >
              <Icon className="h-[18px] w-[18px] text-[var(--primary)]" strokeWidth={1.75} />
              {label}
            </Link>
          ))}
        </div>
      </Modal>
    </div>
  )
}
