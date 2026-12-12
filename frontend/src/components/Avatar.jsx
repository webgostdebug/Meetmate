const palette = ['bg-brand-500', 'bg-indigo-500', 'bg-fuchsia-500', 'bg-sky-500', 'bg-emerald-500']

export default function Avatar({ name = '?', size = 'md' }) {
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const color = palette[name.length % palette.length]
  const dims = size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-16 w-16 text-xl' : 'h-10 w-10 text-sm'
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color} ${dims}`}>
      {initials}
    </span>
  )
}
