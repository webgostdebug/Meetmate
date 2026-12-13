import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'

export default function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-lg">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-ink)]">
        <MapPin className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </span>
      <span className={`font-display text-xl font-semibold tracking-tight ${light ? 'text-white' : 'text-[var(--ink)]'}`}>
        MeetMate
      </span>
    </Link>
  )
}
