import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import GroupCard from '../components/GroupCard'
import PollCard from '../components/PollCard'
import OutingCard from '../components/OutingCard'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../context/AuthContext'
import { api, errorInfo } from '../services/api'

function getMoodSky() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) {
    return {
      greeting: 'Morning coffee & plans ☕',
      gradient: 'from-[#14b8a6] via-[#34d399] to-[#8b5cf6]',
      doodle: '🌤️',
    }
  }
  if (hour >= 12 && hour < 17) {
    return {
      greeting: 'Afternoon squad check-in ☀️',
      gradient: 'from-[#0d9488] via-[#14b8a6] to-[#8b5cf6]',
      doodle: '🧭',
    }
  }
  if (hour >= 17 && hour < 21) {
    return {
      greeting: 'Golden hour meetup vibes ✨',
      gradient: 'from-[#8b5cf6] via-[#14b8a6] to-[#34d399]',
      doodle: '🎟️',
    }
  }
  return {
    greeting: 'Late-night trip scheming 🌙',
    gradient: 'from-[#0f2f2b] via-[#0d9488] to-[#8b5cf6]',
    doodle: '🦉',
  }
}

function countdownLabel(eventDate) {
  if (!eventDate) return null
  const diffMs = new Date(eventDate).getTime() - Date.now()
  if (diffMs <= 0) return 'Happening today! 🎉'
  const hours = Math.floor(diffMs / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)
  if (days >= 1) return `In ${days} ${days === 1 ? 'day' : 'days'} · Pack your bags 🎒`
  return `In ${Math.max(1, hours)}h · Almost showtime! 🚀`
}

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState({ groups: [], polls: [], outings: [] })
  const [activity, setActivity] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.get('/dashboard'), api.get('/notifications')])
      .then(([dashboard, notifications]) => {
        setData(dashboard.data)
        setActivity(notifications.data.notifications.slice(0, 4))
      })
      .catch((err) => setError(errorInfo(err).message))
      .finally(() => setLoading(false))
  }, [])

  const mood = useMemo(() => getMoodSky(), [])
  const upcoming = data.outings.map((outing) => ({ ...outing, place: outing.placeName }))
  const nextOuting = upcoming[0]
  const nextCountdown = nextOuting ? countdownLabel(nextOuting.eventDate) : null

  const stats = [
    { label: 'Groups', value: data.groups.length, emoji: '👯', tint: 'bg-sunny' },
    { label: 'Open polls', value: data.polls.length, emoji: '🗳️', tint: 'bg-peach' },
    { label: 'Upcoming outings', value: upcoming.length, emoji: '🎉', tint: 'bg-mint' },
  ]

  return (
    <>
      <div className={`animate-sky relative mb-6 overflow-hidden rounded-[2rem] bg-gradient-to-br ${mood.gradient} p-6 text-white shadow-xl shadow-brand-600/30 sm:p-8`}>
        <div className="pointer-events-none absolute -right-4 -top-4 select-none text-8xl opacity-15" aria-hidden="true">{mood.doodle}</div>
        <div className="pointer-events-none absolute bottom-3 right-6 hidden select-none gap-2 text-2xl opacity-75 sm:flex" aria-hidden="true">
          <span className="floaty" style={{ '--r': '-8deg' }}>🎟️</span>
          <span className="floaty" style={{ '--r': '8deg', animationDelay: '0.8s' }}>🗺️</span>
          <span className="floaty" style={{ '--r': '-4deg', animationDelay: '1.6s' }}>🥳</span>
        </div>

        <p className="text-sm font-extrabold opacity-95">{mood.greeting}</p>
        <h1 className="mt-1 text-3xl font-black sm:text-4xl">Hello, {user.name.split(' ')[0]}!</h1>
        <p className="mt-1 font-bold opacity-90">
          {nextOuting ? `Next up: ${nextOuting.title} · ${nextCountdown}` : 'Ready to turn group chat talk into real plans?'}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/app/groups" className="btn-squishy border-brand-200 bg-white text-brand-700 shadow-md hover:-translate-y-0.5">＋ New group</Link>
          <Link to="/app/discover" className="btn-squishy border-white/30 bg-white/20 text-white hover:bg-white/30">🔥 Swipe places</Link>
          <Link to="/app/map" className="btn-squishy border-white/30 bg-white/20 text-white hover:bg-white/30">🗺️ Midpoint map</Link>
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}
      {loading ? <p className="text-sm font-bold text-slate-500">Loading your plans...</p> : <>
        <div className="grid gap-4 sm:grid-cols-3">
          {stats.map(({ label, value, emoji, tint }, idx) => (
            <div key={label} className="sticker-card animate-pop group flex items-center gap-4 transition hover:-translate-y-1 hover:shadow-xl" style={{ animationDelay: `${idx * 70}ms` }}>
              <span className={`emoji-wiggle flex h-14 w-14 -rotate-3 items-center justify-center rounded-3xl text-3xl ${tint}`}>{emoji}</span>
              <div><p className="text-3xl font-black text-slate-900">{value}</p><p className="text-sm font-bold text-slate-500">{label}</p></div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-between"><h2 className="text-xl font-black text-brand-900">Your groups</h2><Link to="/app/groups" className="text-sm font-bold text-brand-700">See all</Link></div>
        {data.groups.length ? <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.groups.slice(0, 3).map((group) => <GroupCard key={group.id} group={group} />)}</div>
          : <EmptyState emoji="👯" title="No groups yet" text="Create your first group to start planning." />}

        <h2 className="mb-3 mt-8 text-xl font-black text-brand-900">Open polls</h2>
        {data.polls.length ? <div className="grid gap-4 sm:grid-cols-2">{data.polls.map((poll) => <PollCard key={poll.id} poll={poll} />)}</div>
          : <div className="card text-sm text-slate-500">No active polls. Create one from a group page.</div>}

        <div className="mt-8 flex items-center justify-between"><h2 className="text-xl font-black text-brand-900">Coming up</h2><Link to="/app/outings" className="text-sm font-bold text-brand-700">See all</Link></div>
        {upcoming.length ? <div className="mt-3 grid gap-4 sm:grid-cols-2">{upcoming.map((outing) => <OutingCard key={outing.id} outing={outing} />)}</div>
          : <div className="card text-sm text-slate-500">No upcoming outings yet.</div>}

        <div className="mt-8 flex items-center justify-between"><h2 className="text-xl font-black text-brand-900">Recent activity</h2><Link to="/app/notifications" className="text-sm font-bold text-brand-700">All notifications</Link></div>
        {activity.length ? <ul className="mt-3 space-y-3">{activity.map((item) => <li key={item.id} className="card py-4"><p className="font-bold text-slate-900">{item.title}</p><p className="text-sm text-slate-600">{item.message}</p><p className="mt-1 text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</p></li>)}</ul>
          : <div className="card mt-3 text-sm text-slate-500">Your group updates will show here.</div>}
      </>}
    </>
  )
}
