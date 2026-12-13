import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { getVibe } from '../utils/vibes'

export default function GroupCard({ group }) {
  const vibe = getVibe(group.vibe)
  return (
    <Link
      to={`/app/groups/${group.id}`}
      className="card group block hover:border-[var(--primary)] hover:-translate-y-px"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
          <Users className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </span>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs font-medium capitalize text-[var(--ink-muted)]">
            {group.role?.toLowerCase()}
          </span>
          <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
            {vibe.emoji} {vibe.label}
          </span>
        </div>
      </div>
      <h3 className="font-display mt-4 text-lg font-semibold text-[var(--ink)]">{group.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-[var(--ink-muted)]">{group.description || vibe.tagline}</p>
      <p className="mt-4 text-xs font-medium text-[var(--ink-muted)]">
        {group.members} {group.members === 1 ? 'member' : 'members'}
      </p>
    </Link>
  )
}
