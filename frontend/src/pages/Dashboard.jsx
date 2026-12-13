import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, MapPin, CalendarDays, Users, ArrowRight } from 'lucide-react'
import GroupCard from '../components/GroupCard'
import PollCard from '../components/PollCard'
import OutingCard from '../components/OutingCard'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../context/AuthContext'
import { api, errorInfo } from '../services/api'

function getGreeting() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 21) return 'Good evening'
  return 'Evening plans'
}

function countdownLabel(eventDate) {
  if (!eventDate) return null
  const diffMs = new Date(eventDate).getTime() - Date.now()
  if (diffMs <= 0) return 'Happening today'
  const hours = Math.floor(diffMs / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)
  if (days >= 1) return `In ${days} ${days === 1 ? 'day' : 'days'}`
  return `In ${Math.max(1, hours)} hours`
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

  const greeting = useMemo(() => getGreeting(), [])
  const [todayLabel] = useState(() =>
    new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
  )
  const upcoming = data.outings.map((outing) => ({ ...outing, place: outing.placeName }))
  const nextOuting = upcoming[0]
  const nextCountdown = nextOuting ? countdownLabel(nextOuting.eventDate) : null

  return (
    <>
      <header className="mb-8 flex flex-col gap-4 border-b border-[var(--line)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--ink-muted)]">{todayLabel}</p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            {greeting}, {user.name.split(' ')[0]}.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/groups" className="btn-primary">
            <Plus className="h-4 w-4" strokeWidth={1.75} /> New group
          </Link>
          <Link to="/app/map" className="btn-secondary">
            <MapPin className="h-4 w-4" strokeWidth={1.75} /> Midpoint map
          </Link>
        </div>
      </header>

      {error && (
        <p role="alert" className="mb-6 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[var(--ink-muted)]">Loading your plans...</p>
      ) : (
        <>
          {/* Next Up Ticket Stub */}
          <section className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Next up</h2>
              {nextOuting && (
                <Link to={`/app/outings/${nextOuting.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary)] hover:underline">
                  Open pass <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </Link>
              )}
            </div>
            {nextOuting ? (
              <Link to={`/app/outings/${nextOuting.id}`} className="ticket-card block p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                      {nextCountdown}
                    </span>
                    <h3 className="font-display mt-1 text-2xl font-semibold text-[var(--ink)]">{nextOuting.title}</h3>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      {nextOuting.groupName} · {nextOuting.place}
                    </p>
                  </div>
                  <span className="rubber-stamp border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]">
                    {nextOuting.going} of {nextOuting.total} going
                  </span>
                </div>
                <div className="ticket-tear" />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[var(--primary)]" strokeWidth={1.75} />
                    {nextOuting.date}
                  </span>
                  <span className="font-semibold text-[var(--primary)]">View boarding pass</span>
                </div>
              </Link>
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming outings"
                text="Create a poll or plan a meetup from any of your groups."
                action={<Link to="/app/groups" className="btn-secondary">Browse groups</Link>}
              />
            )}
          </section>

          {/* Compact Stat Strip */}
          <section className="card mb-8 grid divide-y divide-[var(--line)] p-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              { label: 'Groups', value: data.groups.length },
              { label: 'Open polls', value: data.polls.length },
              { label: 'Upcoming outings', value: upcoming.length },
            ].map((stat) => (
              <div key={stat.label} className="flex items-baseline justify-between px-5 py-4 sm:flex-col sm:justify-start">
                <span className="font-display text-3xl font-semibold text-[var(--ink)]">{stat.value}</span>
                <span className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)] sm:mt-1">{stat.label}</span>
              </div>
            ))}
          </section>

          {/* Your Groups */}
          <section className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Your groups</h2>
              <Link to="/app/groups" className="text-sm font-semibold text-[var(--primary)] hover:underline">See all</Link>
            </div>
            {data.groups.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.groups.slice(0, 3).map((group) => <GroupCard key={group.id} group={group} />)}
              </div>
            ) : (
              <EmptyState icon={Users} title="No groups yet" text="Create your first group to start planning." />
            )}
          </section>

          {/* Open Polls */}
          <section className="mb-8">
            <h2 className="font-display mb-3 text-xl font-semibold text-[var(--ink)]">Open polls</h2>
            {data.polls.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {data.polls.map((poll) => <PollCard key={poll.id} poll={poll} />)}
              </div>
            ) : (
              <div className="card text-sm text-[var(--ink-muted)]">No active polls. Create one from a group page.</div>
            )}
          </section>

          {/* Coming Up */}
          <section className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Coming up</h2>
              <Link to="/app/outings" className="text-sm font-semibold text-[var(--primary)] hover:underline">See all</Link>
            </div>
            {upcoming.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {upcoming.map((outing) => <OutingCard key={outing.id} outing={outing} />)}
              </div>
            ) : (
              <div className="card text-sm text-[var(--ink-muted)]">No upcoming outings yet.</div>
            )}
          </section>

          {/* Recent Activity (hairline-separated list) */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Recent activity</h2>
              <Link to="/app/notifications" className="text-sm font-semibold text-[var(--primary)] hover:underline">All notifications</Link>
            </div>
            {activity.length ? (
              <ul className="card divide-y divide-[var(--line)] p-0">
                {activity.map((item) => (
                  <li key={item.id} className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-[var(--ink)]">{item.title}</p>
                    <p className="mt-0.5 text-sm text-[var(--ink-muted)]">{item.message}</p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">{new Date(item.createdAt).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="card text-sm text-[var(--ink-muted)]">Your group updates will show here.</div>
            )}
          </section>
        </>
      )}
    </>
  )
}
