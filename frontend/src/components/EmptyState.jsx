import { Compass } from 'lucide-react'

export default function EmptyState({ icon: Icon = Compass, title, text, action }) {
  return (
    <div className="card flex flex-col items-center py-10 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--primary)]">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[var(--ink-muted)]">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
