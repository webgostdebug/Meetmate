import { Link } from 'react-router-dom'
import { getVibe } from '../utils/vibes'

const tints = ['bg-sunny', 'bg-peach', 'bg-mint', 'bg-sky-soft', 'bg-brand-200']
const emojis = ['🏕️', '🎓', '🍜', '🎬', '🏖️']

export default function GroupCard({ group }) {
  const i = group.name.length % tints.length
  const vibe = getVibe(group.vibe)
  return (
    <Link to={`/app/groups/${group.id}`} className="sticker-card group block transition hover:-translate-y-1 hover:rotate-[0.5deg] hover:shadow-xl">
      <div className="flex items-start justify-between">
        <span className={`emoji-wiggle flex h-14 w-14 -rotate-3 items-center justify-center rounded-3xl text-3xl shadow-sm transition group-hover:rotate-3 ${tints[i]}`}>{emojis[i]}</span>
        <div className="flex flex-col items-end gap-1.5">
          <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold capitalize text-brand-700">{group.role}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${vibe.badge}`}>{vibe.emoji} {vibe.label}</span>
        </div>
      </div>
      <h3 className="mt-4 text-lg font-black text-slate-900">{group.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-500">{group.description || vibe.tagline}</p>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-500">👯 {group.members} {group.members === 1 ? 'member' : 'members'}</span>
      </div>
    </Link>
  )
}
