import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Logo from '../components/Logo'

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-2 sm:flex">
            <a href="/#features" className="btn-ghost">Features</a>
            <a href="/#how" className="btn-ghost">How it works</a>
            <Link to="/login" className="btn-secondary">Log in</Link>
            <Link to="/register" className="btn-primary">Sign up</Link>
          </nav>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--surface-2)] sm:hidden"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
          </button>
        </div>
        {open && (
          <div className="flex flex-col gap-2 border-t border-[var(--line)] bg-[var(--surface)] p-4 sm:hidden">
            <a href="/#features" className="btn-ghost justify-start" onClick={() => setOpen(false)}>Features</a>
            <a href="/#how" className="btn-ghost justify-start" onClick={() => setOpen(false)}>How it works</a>
            <Link to="/login" className="btn-secondary" onClick={() => setOpen(false)}>Log in</Link>
            <Link to="/register" className="btn-primary" onClick={() => setOpen(false)}>Sign up</Link>
          </div>
        )}
      </header>
      <Outlet />
      <footer className="border-t border-[var(--line)] py-10 text-center text-sm text-[var(--ink-muted)]">
        <span className="font-display italic">MeetMate</span> — Less chatting. More meeting.
      </footer>
    </div>
  )
}
