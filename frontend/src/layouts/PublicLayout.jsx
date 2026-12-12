import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Logo from '../components/Logo'

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-white/70 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-3 sm:flex">
            <a href="/#features" className="px-3 text-sm font-extrabold text-slate-600 hover:text-brand-700">Features</a>
            <a href="/#how" className="px-3 text-sm font-extrabold text-slate-600 hover:text-brand-700">How it works</a>
            <Link to="/login" className="btn-secondary">Log in</Link>
            <Link to="/register" className="btn-primary">Sign up 🚀</Link>
          </nav>
          <button className="rounded-full p-2 text-brand-700 sm:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <div className="flex flex-col gap-2 p-4 sm:hidden">
            <Link to="/login" className="btn-secondary" onClick={() => setOpen(false)}>Log in</Link>
            <Link to="/register" className="btn-primary" onClick={() => setOpen(false)}>Sign up 🚀</Link>
          </div>
        )}
      </header>
      <Outlet />
      <footer className="py-10 text-center text-sm font-bold text-slate-500">Made with 💚 for friends who live far apart</footer>
    </div>
  )
}
