export default function EmptyState({ emoji = '🫧', title, text, action }) {
  return (
    <div className="card flex flex-col items-center py-10 text-center">
      <span className="mb-3 text-5xl">{emoji}</span>
      <h3 className="font-extrabold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm font-semibold text-slate-500">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
