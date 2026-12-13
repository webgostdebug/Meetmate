import { Link } from 'react-router-dom'
import { MapPin, Users } from 'lucide-react'

function formatDateParts(dateStr) {
  const parsed = new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return { month: '', day: dateStr }
  return {
    month: parsed.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    day: String(parsed.getDate()),
  }
}

export default function OutingCard({ outing }) {
  const upcoming = outing.status === 'upcoming'
  const pct = outing.total ? Math.round((outing.going / outing.total) * 100) : 0
  const dateParts = formatDateParts(outing.eventDate || outing.date)

  return (
    <Link to={`/app/outings/${outing.id}`} className="ticket-card block p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex w-12 shrink-0 flex-col items-center rounded-xl border border-[var(--line)] bg-[var(--surface-2)] py-1.5 text-center">
            {dateParts.month && (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                {dateParts.month}
              </span>
            )}
            <span className="font-display text-xl font-semibold leading-tight text-[var(--ink)]">
              {dateParts.day}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-xs font-medium text-[var(--ink-muted)]">{outing.groupName}</span>
            <h3 className="font-display truncate text-lg font-semibold text-[var(--ink)]">{outing.title}</h3>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
            upcoming
              ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
              : 'bg-[var(--surface-2)] text-[var(--ink-muted)]'
          }`}
        >
          {upcoming ? 'Upcoming' : 'Past'}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-1.5 text-sm text-[var(--ink-muted)]">
        <MapPin className="h-4 w-4 shrink-0 text-[var(--primary)]" strokeWidth={1.75} />
        <span className="truncate">{outing.place}</span>
      </div>

      <div className="ticket-tear" />

      <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
          {outing.going} of {outing.total} going
        </span>
        <span className="font-semibold text-[var(--primary)]">{pct}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
        <div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: `${pct}%` }} />
      </div>
    </Link>
  )
}
