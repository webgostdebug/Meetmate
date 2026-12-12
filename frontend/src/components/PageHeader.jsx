export default function PageHeader({ title, subtitle, action, emoji }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-brand-900">{emoji && <span className="mr-2">{emoji}</span>}{title}</h1>
        {subtitle && <p className="mt-1 text-sm font-semibold text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
