import { Link } from 'react-router-dom'
import { CalendarDays, Clock, Wallet, MapPin, Vote } from 'lucide-react'

const typeIcons = {
  date: CalendarDays,
  time: Clock,
  budget: Wallet,
  place: MapPin,
}

export default function PollCard({ poll }) {
  const decided = Boolean(poll.winnerOptionId)
  const Icon = typeIcons[poll.type] || Vote
  return (
    <Link
      to={`/app/polls/${poll.id}`}
      className="card block hover:border-[var(--primary)] hover:-translate-y-px"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--primary)]">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {poll.type} poll
          </span>
        </div>
        {decided && (
          <span className="rubber-stamp border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            Decided
          </span>
        )}
      </div>
      <h3 className="font-display mt-3 text-lg font-semibold text-[var(--ink)]">{poll.title}</h3>
      <div className="mt-3 flex items-center gap-4 text-xs font-medium text-[var(--ink-muted)]">
        <span>{poll.votes} {poll.votes === 1 ? 'vote' : 'votes'}</span>
        <span>Closes {poll.deadline}</span>
      </div>
    </Link>
  )
}
