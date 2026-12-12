import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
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
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <form onSubmit={submit} noValidate className="card space-y-4 p-6 sm:p-8">
          <div>
            <h1 className="text-3xl font-black text-brand-900">{isRegister ? 'Join the squad 🎉' : 'Welcome back 👋'}</h1>
            <p className="mt-1 text-sm font-semibold text-slate-500">{isRegister ? 'Create your account and start planning.' : 'Log in to your MeetMate account.'}</p>
          </div>
          {formError && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{formError}</p>}
          {isRegister && <FormField id="name" label="Name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />}
          <FormField id="email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
          <div className="relative">
            <FormField id="password" label="Password" type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} error={errors.password} autoComplete={isRegister ? 'new-password' : 'current-password'} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-4 top-10 text-slate-400 hover:text-brand-600" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {isRegister && <FormField id="confirm" label="Confirm password" type={show ? 'text' : 'password'} value={form.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />}
          {isRegister && (
            <div>
              <label className="flex items-start gap-2 text-sm font-semibold text-slate-600">
                <input type="checkbox" checked={form.terms} onChange={set('terms')} className="mt-0.5 h-4 w-4 accent-brand-600" />
                I agree to the terms and privacy policy.
              </label>
              {errors.terms && <p className="mt-1 text-xs font-bold text-red-600" role="alert">{errors.terms}</p>}
            </div>
          )}
          <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'One moment...' : isRegister ? 'Create account 🚀' : 'Log in'}</button>
          <p className="text-center text-sm font-semibold text-slate-500">
            {isRegister ? 'Already have an account? ' : 'New to MeetMate? '}
            <Link to={isRegister ? '/login' : '/register'} className="font-extrabold text-brand-700 hover:underline">{isRegister ? 'Log in' : 'Sign up'}</Link>
          </p>
        </form>
      </div>
    </div>
  )
}
