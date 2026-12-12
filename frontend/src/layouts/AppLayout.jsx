import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, Moon, Sun, Download } from 'lucide-react'
import Logo from '../components/Logo'
import Avatar from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const nav = [
  { to: '/app', label: 'Home', emoji: '🏠', end: true },
  { to: '/app/groups', label: 'Groups', emoji: '👯' },
  { to: '/app/map', label: 'Map', emoji: '🗺️' },
  { to: '/app/discover', label: 'Discover', emoji: '🧭' },
  { to: '/app/outings', label: 'Outings', emoji: '🎉' },
  { to: '/app/calendar', label: 'Calendar', emoji: '📅' },
  { to: '/app/notifications', label: 'Alerts', emoji: '🔔' },
  { to: '/app/profile', label: 'Profile', emoji: '😎' },
]

const sideClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-extrabold transition ${
    isActive ? 'bg-gradient-to-r from-brand-600 to-indigo-accent text-white shadow-md shadow-brand-600/30' : 'text-slate-600 hover:bg-brand-50'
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

  useEffect(() => {
    document.documentElement.dataset.theme = nightOut ? 'night' : 'mint'
    localStorage.setItem('meetmate_theme', nightOut ? 'night' : 'mint')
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
  const mobileNav = nav.filter((n) => ['Home', 'Groups', 'Map', 'Outings', 'Alerts'].includes(n.label))

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r-2 border-white bg-white/80 p-4 backdrop-blur lg:flex">
        <div className="px-2 py-2"><Logo to="/app" /></div>
        <nav className="mt-6 flex flex-col gap-1.5">
          {nav.map(({ to, label, emoji, end }) => (
            <NavLink key={to} to={to} end={end} className={sideClass}>
              <span className="text-lg">{emoji}</span> {label === 'Alerts' ? 'Notifications' : label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-3xl bg-gradient-to-br from-brand-500 to-indigo-accent p-4 text-white">
          <p className="font-black">Less chatting.</p>
          <p className="text-sm font-bold opacity-90">More meeting. ✨</p>
        </div>
      </aside>

      <header className="sticky top-0 z-[500] flex h-16 items-center gap-3 border-b-2 border-white bg-white/70 px-4 backdrop-blur sm:px-6">
        <div className="lg:hidden"><Logo to="/app" /></div>
        <form className="relative hidden max-w-sm flex-1 sm:block" onSubmit={(event) => { event.preventDefault(); navigate(`/app/groups?search=${encodeURIComponent(search)}`) }}>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search groups..." className="input pl-10" aria-label="Search groups" />
        </form>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {notificationError && <span className="hidden text-xs font-bold text-red-600 sm:inline" role="status">{notificationError}</span>}
          {installPrompt && (
            <button
              type="button"
              onClick={async () => { await installPrompt.prompt(); setInstallPrompt(null) }}
              className="hidden items-center gap-1 rounded-full bg-brand-100 px-3 py-1.5 text-xs font-extrabold text-brand-800 sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" /> Install App
            </button>
          )}
          <button
            type="button"
            onClick={() => setNightOut((n) => !n)}
            aria-label={nightOut ? 'Switch to Mint Fresh theme' : 'Switch to Night Out dark theme'}
            title={nightOut ? 'Mint Fresh Mode' : 'Night Out Mode'}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-brand-100 bg-brand-50 px-3 py-1.5 text-xs font-extrabold text-brand-800 transition hover:scale-105"
          >
            {nightOut ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-violet-600" />}
            <span className="hidden sm:inline">{nightOut ? 'Mint' : 'Night Out'}</span>
          </button>
          <Link to="/app/notifications" className="relative rounded-full bg-brand-50 p-2.5 text-lg transition hover:scale-105" aria-label="Notifications">
            🔔
            {unread > 0 && <span className="radar-dot absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-500 px-1 text-[11px] font-black text-white">{unread}</span>}
          </Link>
          <Link to="/app/profile" aria-label="Profile"><Avatar name={user.name} size="sm" /></Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-10">
        <div key={location.pathname} className="animate-pop">
          <Outlet />
        </div>
      </main>

      <nav className="fixed inset-x-3 bottom-3 z-[500] grid grid-cols-5 rounded-3xl border-2 border-white bg-white/90 p-1.5 shadow-xl backdrop-blur lg:hidden">
        {mobileNav.map(({ to, label, emoji, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-extrabold ${isActive ? 'bg-brand-100 text-brand-700' : 'text-slate-500'}`}>
            <span className="text-lg">{emoji}</span>{label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
