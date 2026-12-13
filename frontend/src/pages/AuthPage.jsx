import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, MapPin } from 'lucide-react'
import Logo from '../components/Logo'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { errorInfo } from '../services/api'

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const location = useLocation()
  const { login, register } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', terms: false })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  // Quick checks in the browser. The server re-checks everything, so these are only for convenience.
  const validate = () => {
    const e = {}
    if (isRegister && form.name.trim().length < 2) e.name = 'Enter your name.'
    if (!emailOk(form.email)) e.email = 'Enter a valid email address.'
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters.'
    if (isRegister && form.confirm !== form.password) e.confirm = 'Passwords do not match.'
    if (isRegister && !form.terms) e.terms = 'Please accept the terms.'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    setFormError('')
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      if (isRegister) await register({ name: form.name, email: form.email, password: form.password })
      else await login({ email: form.email, password: form.password })
      navigate(location.state?.from || '/app', { replace: true })
    } catch (err) {
      const { message, fields } = errorInfo(err)
      setErrors(fields)
      setFormError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-[var(--bg)] text-[var(--ink)] lg:grid-cols-2">
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8"><Logo /></div>
          <form onSubmit={submit} noValidate className="card space-y-4 p-6 sm:p-8">
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)]">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                {isRegister ? 'Set up your profile and start planning with friends.' : 'Log in to your MeetMate account.'}
              </p>
            </div>
            {formError && (
              <p role="alert" className="rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]">
                {formError}
              </p>
            )}
            {isRegister && <FormField id="name" label="Name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />}
            <FormField id="email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
            <div className="relative">
              <FormField id="password" label="Password" type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} error={errors.password} autoComplete={isRegister ? 'new-password' : 'current-password'} />
              <button
                type="button"
                onClick={() => setShow(!show)}
                className="absolute right-3 top-[34px] inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)]"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff className="h-4 w-4" strokeWidth={1.75} /> : <Eye className="h-4 w-4" strokeWidth={1.75} />}
              </button>
            </div>
            {isRegister && <FormField id="confirm" label="Confirm password" type={show ? 'text' : 'password'} value={form.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />}
            {isRegister && (
              <div>
                <label className="flex items-start gap-2.5 text-sm text-[var(--ink-muted)]">
                  <input type="checkbox" checked={form.terms} onChange={set('terms')} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                  I agree to the terms and privacy policy.
                </label>
                {errors.terms && <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">{errors.terms}</p>}
              </div>
            )}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'One moment...' : isRegister ? 'Create account' : 'Log in'}
            </button>
            <p className="text-center text-sm text-[var(--ink-muted)]">
              {isRegister ? 'Already have an account? ' : 'New to MeetMate? '}
              <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-[var(--primary)] hover:underline">
                {isRegister ? 'Log in' : 'Sign up'}
              </Link>
            </p>
          </form>
        </div>
      </div>

      {/* Editorial Right Panel */}
      <aside className="hidden flex-col justify-center border-l border-[var(--line)] bg-[var(--surface-2)] p-12 lg:flex">
        <div className="mx-auto w-full max-w-sm">
          <div className="ticket-card p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-ink)]">Boarding Pass</p>
                <h2 className="font-display mt-1 text-xl font-semibold text-[var(--ink)]">Friday Night Bowls</h2>
              </div>
              <span className="rubber-stamp border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]">Ready</span>
            </div>
            <div className="mt-4 flex items-center gap-2 text-sm text-[var(--ink-muted)]">
              <MapPin className="h-4 w-4 text-[var(--primary)]" strokeWidth={1.75} />
              <span>Equal-distance spot · 15 min each</span>
            </div>
            <div className="ticket-tear" />
            <p className="text-xs font-medium text-[var(--ink-muted)]">5 of 5 friends confirmed</p>
          </div>
          <p className="font-display mt-6 text-lg italic text-[var(--ink-muted)]">
            “Less chatting. More meeting.”
          </p>
        </div>
      </aside>
    </div>
  )
}
