import { Link } from 'react-router-dom'

export default function OutingCard({ outing }) {
  const upcoming = outing.status === 'upcoming'
  const pct = outing.total ? Math.round((outing.going / outing.total) * 100) : 0
  return (
    <Link to={`/app/outings/${outing.id}`} className="ticket-card block p-5 transition hover:-translate-y-1 hover:shadow-xl">
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-extrabold text-brand-700">{outing.groupName}</span>
        <span className={`rubber-stamp ${upcoming ? 'border-emerald-500 bg-mint/50 text-emerald-800' : 'border-slate-300 bg-slate-100 text-slate-600'}`}>
          {upcoming ? 'Pass · Coming up' : 'Memory Stub'}
        </span>
      </div>
      <h3 className="mt-3 text-lg font-black text-slate-900">{outing.title}</h3>
      <div className="mt-2 space-y-1 text-sm font-bold text-slate-500">
        <p>📅 {outing.date}</p>
        <p>📍 {outing.place}</p>
      </div>
      <div className="ticket-tear" />
      <div className="flex items-center justify-between text-xs font-extrabold text-slate-500">
        <span>🎟️ {outing.going} of {outing.total} going</span>
        <span className="text-brand-700">{pct}% squad</span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-brand-100">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-accent transition-all" style={{ width: `${pct}%` }} />
      </div>
    </Link>
  )
}
