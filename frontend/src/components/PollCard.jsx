import { Link } from 'react-router-dom'

const icons = { date: '📅', time: '⏰', budget: '💸', place: '📍' }

export default function PollCard({ poll }) {
  const decided = Boolean(poll.winnerOptionId)
  return (
    <Link to={`/app/polls/${poll.id}`} className="sticker-card group block transition hover:-translate-y-1 hover:shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="emoji-wiggle flex h-10 w-10 items-center justify-center rounded-2xl bg-sunny text-xl">{icons[poll.type] || '🗳️'}</span>
          <span className="text-xs font-extrabold uppercase tracking-wide text-brand-600">{poll.type} poll</span>
        </div>
        {decided && (
          <span className="rubber-stamp border-amber-500 bg-sunny/70 text-amber-900">🎡 Decided</span>
        )}
      </div>
      <h3 className="mt-3 font-black text-slate-900">{poll.title}</h3>
      <div className="mt-3 flex items-center gap-4 text-sm font-bold text-slate-500">
        <span>🗳️ {poll.votes} votes</span>
        <span>⏳ {poll.deadline}</span>
      </div>
    </Link>
  )
}
