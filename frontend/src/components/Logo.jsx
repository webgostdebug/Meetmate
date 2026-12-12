import { Link } from 'react-router-dom'

export default function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <span className="flex h-10 w-10 -rotate-6 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-accent text-xl shadow-md shadow-brand-600/30">
        📍
      </span>
      <span className={`text-xl font-black tracking-tight ${light ? 'text-white' : 'text-brand-900'}`}>MeetMate</span>
    </Link>
  )
}
