import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import Avatar from '../components/Avatar'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { errorInfo } from '../services/api'

export default function Profile() {
  const navigate = useNavigate()
  const { user, updateProfile, logout } = useAuth()
  const [name, setName] = useState(user.name)
  const [city, setCity] = useState(user.city || '')
  const [latitude, setLatitude] = useState(user.latitude ?? '')
  const [longitude, setLongitude] = useState(user.longitude ?? '')
  const [maxBudget, setMaxBudget] = useState(user.maxBudget ?? '')
  const [dealbreakers, setDealbreakers] = useState(user.dealbreakers ?? [])
  const [upiId, setUpiId] = useState(user.upiId || '')
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' })
  const [status, setStatus] = useState({ type: '', text: '' })
  const [errors, setErrors] = useState({})
  const [locationMessage, setLocationMessage] = useState('')

  const run = async (input, okText, after) => {
    setErrors({}); setStatus({ type: '', text: '' })
    try {
      await updateProfile(input)
      setStatus({ type: 'ok', text: okText })
      after?.()
    } catch (err) {
      const { message, fields } = errorInfo(err)
      setErrors(fields); setStatus({ type: 'error', text: message })
    }
  }

  const doLogout = async () => { await logout(); navigate('/', { replace: true }) }

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage('This browser does not support location access.')
      return
    }
    setLocationMessage('Requesting your location...')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(coords.latitude)
        setLongitude(coords.longitude)
        setLocationMessage('Location filled in. Save below to share it with your group members.')
      },
      () => setLocationMessage('Location was not available. You can enter approximate coordinates manually.'),
      { timeout: 10000 },
    )
  }

  const saveLocation = (event) => {
    event.preventDefault()
    if ((latitude === '') !== (longitude === '')) {
      setStatus({ type: 'error', text: 'Enter both coordinates, or leave both empty.' })
      return
    }
    run({
      city: city.trim() || null,
      latitude: latitude === '' ? null : Number(latitude),
      longitude: longitude === '' ? null : Number(longitude),
    }, 'Location settings saved.')
  }

  return (
    <>
      <PageHeader title="Profile" subtitle="Manage your account." />
      {status.text && (
        <p role="status" className={`mb-4 max-w-xl rounded-xl px-4 py-3 text-sm font-medium ${status.type === 'ok' ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'}`}>{status.text}</p>
      )}
      <form onSubmit={(e) => { e.preventDefault(); run({ name, upiId: upiId.trim() || null }, 'Profile saved ✅') }} className="card max-w-xl space-y-4">
        <Avatar name={user.name} size="lg" />
        <FormField id="pname" label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <FormField id="pemail" label="Email" value={user.email} disabled readOnly />
        <FormField id="pupi" label="UPI ID (optional, for instant settle-up links)" placeholder="e.g. name@okicici" value={upiId} onChange={(e) => setUpiId(e.target.value)} />
        <button className="btn-primary">Save changes</button>
      </form>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          run({ maxBudget: maxBudget === '' ? null : Number(maxBudget), dealbreakers }, 'Comfort & dietary preferences saved ✅')
        }}
        className="card mt-5 max-w-xl space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Budget Comfort &amp; Dealbreakers</h2>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">Your max budget stays private—groups only see whether a place fits everyone.</p>
        </div>
        <FormField id="pbudget" label="Private comfortable max budget per outing (₹)" type="number" min="0" placeholder="e.g. 800" value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} />
        <div>
          <span className="label">Dealbreakers & Dietary Tags</span>
          <div className="flex flex-wrap gap-2">
            {[
              ['veg_only', '🥗 Veg only'],
              ['no_alcohol', '🚫 No alcohol'],
              ['wheelchair_access', '♿ Wheelchair access'],
              ['halal', '🌙 Halal'],
              ['pet_friendly', '🐾 Pet friendly'],
            ].map(([key, label]) => {
              const active = dealbreakers.includes(key)
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDealbreakers((prev) => (active ? prev.filter((x) => x !== key) : [...prev, key]))}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${active ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>
        <button className="btn-primary">Save preferences</button>
      </form>

      <form onSubmit={saveLocation} className="card mt-5 max-w-xl space-y-4">
        <div><h2 className="font-display text-lg font-semibold text-[var(--ink)]">Location sharing</h2><p className="mt-1 text-sm text-[var(--ink-muted)]">Your group members can see this location and use it to find a meeting midpoint. Share an approximate city-center location if you prefer.</p></div>
        <FormField id="profile-city" label="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="profile-latitude" label="Latitude" type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
          <FormField id="profile-longitude" label="Longitude" type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
        </div>
        {locationMessage && <p className="text-xs text-slate-500" role="status">{locationMessage}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={useCurrentLocation}>Use my current location</button>
          <button className="btn-primary">Save location</button>
          <button type="button" className="btn-secondary" onClick={() => { setLatitude(''); setLongitude(''); setCity('') }}>Clear shared location</button>
        </div>
      </form>

      <form onSubmit={(e) => { e.preventDefault(); run(pw, 'Password changed. Other devices were logged out 🔒', () => setPw({ currentPassword: '', newPassword: '' })) }} className="card mt-5 max-w-xl space-y-4">
        <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Change password</h2>
        <FormField id="curpw" label="Current password" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} error={errors.currentPassword} />
        <FormField id="newpw" label="New password" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} error={errors.newPassword} />
        <button className="btn-secondary">Update password</button>
      </form>

      <button className="btn-secondary mt-6" onClick={doLogout}>Log out 👋</button>
    </>
  )
}
