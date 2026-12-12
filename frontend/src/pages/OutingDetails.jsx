import { useEffect, useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { CalendarDays, MapPin, Wallet, Flag, Check, Plus, Trash2, Sparkles, Camera, Star, Send, Share2, Download, Navigation } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Avatar from '../components/Avatar'
import { api, errorInfo } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { launchConfetti } from '../utils/confetti'
import { getVibe } from '../utils/vibes'
import { distanceKm } from '../utils/geo'
import { drawCard } from '../utils/dares'
import { shareToWhatsApp, downloadShareCard } from '../utils/shareCard'

const responseLabels = [['GOING', 'Going 🙌'], ['MAYBE', 'Maybe 🤔'], ['NOT_GOING', 'Can\'t make it 😅']]
const LIVE_CHIPS = [
  { key: 'ON_MY_WAY', label: '🚗 On my way' },
  { key: 'COFFEE', label: '☕ Grabbing coffee' },
  { key: 'LATE_10', label: '⏰ 10 min late' },
  { key: 'AT_SPOT', label: '📍 At the spot' },
  { key: 'NONE', label: 'Clear' },
]
const PACKING_PRESETS = [
  { emoji: '🔊', label: 'Speaker' },
  { emoji: '🃏', label: 'UNO cards' },
  { emoji: '🔋', label: 'Power bank' },
  { emoji: '🍿', label: 'Snacks' },
  { emoji: '💧', label: 'Water' },
  { emoji: '📸', label: 'Camera' },
]
const CHAT_REACTIONS = ['👍', '😂', '🔥', '❤️', '🎉']

const dotIcon = (emoji, bg) =>
  L.divIcon({
    className: '',
    html: `<div style="width:32px;height:32px;border-radius:9999px;background:${bg};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.25);border:3px solid #fff;font-size:15px">${emoji}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  })

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file.'))
      img.onload = () => {
        const max = 800
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function OutingDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [outing, setOuting] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [itemLabel, setItemLabel] = useState('')
  const [itemEmoji, setItemEmoji] = useState('🎒')
  const [note, setNote] = useState('')
  const [noteSaved, setNoteSaved] = useState(false)
  const [cardText, setCardText] = useState('')
  const [cardKind, setCardKind] = useState('dare')
  const [caption, setCaption] = useState('')
  const [chatText, setChatText] = useState('')
  const [ratingForm, setRatingForm] = useState({ placeScore: 5, vibeScore: 5, hostScore: 5, comment: '' })
  const [ratingSaved, setRatingSaved] = useState(false)

  useEffect(() => {
    let active = true
    api.get(`/outings/${id}`)
      .then(({ data }) => {
        if (!active) return
        setOuting(data.outing)
        setNote(data.outing.scrapbookNote || '')
        if (data.outing.myRating) {
          setRatingForm({
            placeScore: data.outing.myRating.placeScore,
            vibeScore: data.outing.myRating.vibeScore,
            hostScore: data.outing.myRating.hostScore,
            comment: data.outing.myRating.comment || '',
          })
        }
      })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  const updateRsvp = async (response) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.put(`/outings/${id}/rsvp`, { response })
      setOuting(data.outing)
      if (response === 'GOING') launchConfetti(32)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const updateLiveStatus = async (status) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.put(`/outings/${id}/live-status`, { status })
      setOuting(data.outing)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const toggleLiveLocation = () => {
    if (outing?.myLiveLocActive) {
      setSaving(true)
      api.put(`/outings/${id}/live-location`, { stop: true })
        .then(({ data }) => setOuting(data.outing))
        .catch((err) => setError(errorInfo(err).message))
        .finally(() => setSaving(false))
      return
    }
    if (!navigator.geolocation) {
      setError('Your browser does not support live location.')
      return
    }
    setSaving(true); setError('')
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { data } = await api.put(`/outings/${id}/live-location`, {
            lat: coords.latitude,
            lng: coords.longitude,
            durationMinutes: 120,
          })
          setOuting(data.outing)
        } catch (err) {
          setError(errorInfo(err).message)
        } finally {
          setSaving(false)
        }
      },
      () => { setSaving(false); setError('Could not access GPS location.') },
      { timeout: 10000 },
    )
  }

  const revealMystery = async () => {
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/outings/${id}/reveal`)
      setOuting(data.outing)
      launchConfetti(48)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const addPacking = async (label, emoji = itemEmoji) => {
    if (!label.trim()) return
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/outings/${id}/packing`, { label: label.trim(), emoji })
      setOuting(data.outing)
      setItemLabel('')
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const toggleClaim = async (itemId) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.put(`/outings/${id}/packing/${itemId}/claim`)
      setOuting(data.outing)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const removeItem = async (itemId) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.delete(`/outings/${id}/packing/${itemId}`)
      setOuting(data.outing)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const saveScrapbook = async (event) => {
    event.preventDefault()
    setSaving(true); setError(''); setNoteSaved(false)
    try {
      const { data } = await api.patch(`/outings/${id}/scrapbook`, { scrapbookNote: note })
      setOuting(data.outing)
      setNoteSaved(true)
      launchConfetti(28)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setSaving(true); setError('')
    try {
      const imageData = await compressImage(file)
      const { data } = await api.post(`/outings/${id}/photos`, { imageData, caption })
      setOuting(data.outing)
      setCaption('')
      launchConfetti(24)
    } catch (err) {
      setError(err?.response ? errorInfo(err).message : err.message)
    } finally {
      setSaving(false)
      event.target.value = ''
    }
  }

  const deletePhoto = async (photoId) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.delete(`/outings/${id}/photos/${photoId}`)
      setOuting(data.outing)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const saveRating = async (event) => {
    event.preventDefault()
    setSaving(true); setError(''); setRatingSaved(false)
    try {
      const { data } = await api.put(`/outings/${id}/rate`, ratingForm)
      setOuting(data.outing)
      setRatingSaved(true)
      launchConfetti(26)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    if (!chatText.trim()) return
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/outings/${id}/messages`, { text: chatText.trim() })
      setOuting(data.outing)
      setChatText('')
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const reactMessage = async (msgId, emoji) => {
    setError('')
    try {
      const { data } = await api.put(`/outings/${id}/messages/${msgId}/react`, { emoji })
      setOuting(data.outing)
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const deleteMessage = async (msgId) => {
    setError('')
    try {
      const { data } = await api.delete(`/outings/${id}/messages/${msgId}`)
      setOuting(data.outing)
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const deleteOuting = async () => {
    if (!window.confirm('Delete this outing?')) return
    setSaving(true); setError('')
    try {
      await api.delete(`/outings/${id}`)
      navigate('/app/outings')
    } catch (err) {
      setError(errorInfo(err).message)
      setSaving(false)
    }
  }

  const liveAttendees = useMemo(
    () => (outing?.attendees ?? []).filter((a) => a.liveLocActive && a.liveLat != null && a.liveLng != null),
    [outing],
  )

  if (loading) return <p className="text-sm font-bold text-slate-500">Loading outing...</p>
  if (!outing) return <div role="alert" className="card">{error || 'Outing not found.'} <Link to="/app/outings" className="text-brand-700 underline">Back</Link></div>

  const rows = [
    [CalendarDays, 'Date', new Date(outing.eventDate).toLocaleString()],
    [MapPin, 'Place', outing.mysteryHidden ? '🎭 Mystery Spot — reveals on meetup day!' : (outing.place?.name ?? outing.meetingPoint ?? 'Place to be decided')],
    [Flag, 'Meeting point', outing.meetingPoint || 'Not set'],
    [Wallet, 'Budget', outing.budget == null ? 'Not set' : `₹${outing.budget} per person`],
  ]
  const goingCount = outing.attendees.filter((attendee) => attendee.response === 'GOING').length
  const respondedCount = outing.attendees.filter((attendee) => attendee.response !== 'PENDING').length
  const vibe = getVibe(outing.group?.vibe)
  const statusMap = Object.fromEntries(LIVE_CHIPS.map((c) => [c.key, c.label]))
  const placeTarget = outing.place?.latitude != null ? { lat: outing.place.latitude, lng: outing.place.longitude } : null
  const mapCenter = placeTarget || (liveAttendees[0] ? { lat: liveAttendees[0].liveLat, lng: liveAttendees[0].liveLng } : null)

  const etaMinutes = (attendee) => {
    if (!placeTarget || !attendee.liveLocActive || attendee.liveLat == null) return null
    const km = distanceKm({ lat: attendee.liveLat, lng: attendee.liveLng }, placeTarget)
    return Math.max(1, Math.round((km * 1.3 / 35) * 60))
  }

  return (
    <>
      <PageHeader emoji="🎟️" title={outing.title} subtitle={`${outing.group.name} · ${vibe.emoji} ${vibe.label} Vibe`}
        action={
          <button type="button" disabled={saving} onClick={deleteOuting} className="btn-secondary border-rose-200 text-rose-700 hover:bg-rose-50">
            <Trash2 className="h-4 w-4" /> Delete outing
          </button>
        } />
      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}

      {outing.mysteryHidden && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-violet-300 bg-gradient-to-r from-violet-100 to-teal-100 px-5 py-4">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-violet-800">🎭 Mystery Meetup Mode</p>
            <p className="font-black text-slate-900">The destination is hidden until {new Date(outing.eventDate).toLocaleDateString()}!</p>
          </div>
          <button type="button" onClick={revealMystery} disabled={saving} className="btn-primary">🎁 Reveal early</button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {/* Squad Boarding Pass Ticket */}
          <section className="ticket-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest text-brand-600">Squad Boarding Pass</span>
              <span className={`rubber-stamp ${outing.myResponse === 'GOING' ? 'border-emerald-500 bg-mint/60 text-emerald-900' : 'border-brand-400 bg-brand-50 text-brand-800'}`}>
                {outing.myResponse === 'GOING' ? 'Boarded 🙌' : outing.myResponse}
              </span>
            </div>

            <div className="mt-4 space-y-3.5">
              {rows.map(([Icon, label, value]) => (
                <div key={label} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Icon className="h-4 w-4" /></span>
                  <div><p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{label}</p><p className="font-bold text-slate-900">{value}</p></div>
                </div>
              ))}
            </div>

            <div className="ticket-tear" />

            <p className="text-sm font-extrabold text-slate-600">{goingCount} going · {respondedCount} responded / {outing.attendees.length} invited</p>
            <div className="mt-3">
              <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">Your RSVP</p>
              <div className="flex flex-wrap gap-2">
                {responseLabels.map(([value, label]) => (
                  <button key={value} disabled={saving} onClick={() => updateRsvp(value)} aria-pressed={outing.myResponse === value}
                    className={`btn-squishy ${outing.myResponse === value ? 'border-brand-800 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-brand-50'}`}>{label}</button>
                ))}
              </div>
            </div>
          </section>

          {/* Meetup Radar + Live Location Sharing + Auto-ETA */}
          <section className="sticker-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-black text-brand-900">📡 Meetup Radar &amp; Live Dots</h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">1-tap arrival status + opt-in live GPS dot (auto-expires in 2h).</p>
              </div>
              <button type="button" onClick={toggleLiveLocation} disabled={saving} className={`btn-secondary text-xs ${outing.myLiveLocActive ? 'border-emerald-500 bg-mint/40' : ''}`}>
                <Navigation className="h-3.5 w-3.5" /> {outing.myLiveLocActive ? 'Stop live dot' : 'Share live dot (2h)'}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {LIVE_CHIPS.map((chip) => {
                const active = (chip.key === 'NONE' && !outing.myLiveStatus) || outing.myLiveStatus === chip.key
                return (
                  <button
                    key={chip.key}
                    type="button"
                    disabled={saving}
                    onClick={() => updateLiveStatus(chip.key)}
                    className={`btn-squishy px-3 py-1.5 text-xs ${active && chip.key !== 'NONE' ? 'border-indigo-700 bg-indigo-accent text-white' : 'border-brand-100 bg-brand-50/40 text-slate-700 hover:bg-brand-100/70'}`}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </div>

            {mapCenter && (liveAttendees.length > 0 || placeTarget) && (
              <div className="meetmate-map mt-4 h-52 overflow-hidden rounded-2xl border border-brand-100">
                <MapContainer center={[mapCenter.lat, mapCenter.lng]} zoom={12} scrollWheelZoom={false} className="h-full w-full">
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  {placeTarget && (
                    <Marker position={[placeTarget.lat, placeTarget.lng]} icon={dotIcon('🎯', '#8b5cf6')}>
                      <Popup><b>{outing.place?.name || 'Meetup Spot'}</b></Popup>
                    </Marker>
                  )}
                  {liveAttendees.map((a) => (
                    <Marker key={a.id} position={[a.liveLat, a.liveLng]} icon={dotIcon('🏃', '#14b8a6')}>
                      <Popup><b>{a.user.name}</b>{etaMinutes(a) != null ? ` · ~${etaMinutes(a)} min away` : ''}</Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>
            )}

            <ul className="mt-4 space-y-2 border-t border-brand-50 pt-3">
              {outing.attendees.map((a) => {
                const eta = etaMinutes(a)
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={a.user.name} size="sm" />
                      <span className="font-bold text-slate-800">{a.user.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {eta != null && (
                        <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-extrabold text-brand-900">🛣️ ~{eta} min away</span>
                      )}
                      {a.liveStatus && statusMap[a.liveStatus] && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sunny/80 px-2.5 py-0.5 text-xs font-extrabold text-amber-950">
                          <span className="radar-dot h-2 w-2 rounded-full bg-emerald-500 text-emerald-500" aria-hidden="true" />
                          {statusMap[a.liveStatus]}
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-600">{a.response.replace('_', ' ')}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Dares & Icebreakers Deck */}
          <section className="sticker-card bg-gradient-to-br from-white to-peach/30">
            <h2 className="font-black text-brand-900">🃏 Dares &amp; Icebreakers</h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">Tailored to your {vibe.emoji} {vibe.label} group vibe.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setCardKind('dare'); setCardText(drawCard(vibe.key, 'dares')) }} className="btn-primary text-xs">🔥 Random Dare</button>
              <button type="button" onClick={() => { setCardKind('icebreaker'); setCardText(drawCard(vibe.key, 'icebreakers')) }} className="btn-secondary text-xs">💬 Conversation Starter</button>
            </div>
            {cardText && (
              <div className="animate-pop mt-3 rounded-2xl border-2 border-brand-200 bg-white p-4">
                <p className="text-[11px] font-black uppercase tracking-wider text-brand-600">{cardKind === 'dare' ? '🔥 Squad Dare' : '💬 Icebreaker'}</p>
                <p className="mt-1 font-extrabold text-slate-900">{cardText}</p>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {/* Packing / Bring-List Bingo */}
          <section className="sticker-card">
            <h2 className="font-black text-brand-900">🎒 Bring-List Bingo</h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">Claim items so nobody brings three Bluetooth speakers and zero water.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PACKING_PRESETS.map((preset) => (
                <button key={preset.label} type="button" disabled={saving} onClick={() => addPacking(preset.label, preset.emoji)}
                  className="rounded-full border border-brand-200 bg-brand-50/50 px-2.5 py-1 text-xs font-extrabold text-brand-800 hover:bg-brand-100">
                  ＋ {preset.emoji} {preset.label}
                </button>
              ))}
            </div>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); addPacking(itemLabel, itemEmoji) }}>
              <select aria-label="Item emoji" className="input w-20 px-2 text-center" value={itemEmoji} onChange={(e) => setItemEmoji(e.target.value)}>
                {['🎒', '🔊', '🃏', '🔋', '🍿', '💧', '📸', '🕶️', '🎸'].map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
              <input className="input flex-1" placeholder="Add custom item..." value={itemLabel} onChange={(e) => setItemLabel(e.target.value)} />
              <button type="submit" className="btn-primary px-4" disabled={saving || !itemLabel.trim()} aria-label="Add packing item"><Plus className="h-4 w-4" /></button>
            </form>
            <ul className="mt-4 space-y-2">
              {outing.packingItems?.length ? outing.packingItems.map((item) => {
                const claimedByMe = item.claimedById === user.id
                const claimedByOther = item.claimedById && !claimedByMe
                return (
                  <li key={item.id} className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-sm ${item.claimedById ? 'border-emerald-200 bg-mint/30' : 'border-brand-50 bg-white'}`}>
                    <button type="button" disabled={saving || claimedByOther} onClick={() => toggleClaim(item.id)} className="flex flex-1 items-center gap-2 text-left font-bold text-slate-800 disabled:cursor-not-allowed">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 ${item.claimedById ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 bg-white'}`}>
                        {item.claimedById && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span>{item.emoji} {item.label}</span>
                    </button>
                    <div className="flex items-center gap-2">
                      {item.claimedBy ? (
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">{claimedByMe ? 'You got it!' : item.claimedBy.name.split(' ')[0]}</span>
                      ) : <span className="text-xs font-bold text-brand-600">Tap to claim</span>}
                      <button type="button" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.label}`} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </li>
                )
              }) : <li className="rounded-2xl bg-brand-50/40 p-3 text-xs font-semibold text-slate-500">No items yet—tap a quick preset above!</li>}
            </ul>
          </section>

          {/* Group Chat-Lite */}
          <section className="sticker-card">
            <h2 className="font-black text-brand-900">💬 Outing Mini-Thread</h2>
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
              {outing.messages?.length ? outing.messages.map((m) => (
                <div key={m.id} className="rounded-2xl bg-brand-50/50 p-3 text-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-brand-800">{m.user.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {m.userId === user.id && (
                        <button type="button" onClick={() => deleteMessage(m.id)} aria-label="Delete message" className="text-slate-400 hover:text-rose-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 font-semibold text-slate-800">{m.text}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {CHAT_REACTIONS.map((emoji) => {
                      const users = Array.isArray(m.reactions?.[emoji]) ? m.reactions[emoji] : []
                      const mine = users.includes(user.id)
                      return (
                        <button key={emoji} type="button" onClick={() => reactMessage(m.id, emoji)}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${mine ? 'border-brand-400 bg-brand-100 text-brand-900' : 'border-slate-200 bg-white text-slate-500'}`}>
                          {emoji}{users.length ? ` ${users.length}` : ''}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )) : <p className="text-xs font-semibold text-slate-500">No messages yet—drop a quick update!</p>}
            </div>
            <form onSubmit={sendMessage} className="mt-3 flex gap-2">
              <input className="input flex-1" placeholder="Quick update..." value={chatText} onChange={(e) => setChatText(e.target.value)} />
              <button type="submit" className="btn-primary px-4" disabled={saving || !chatText.trim()} aria-label="Send message"><Send className="h-4 w-4" /></button>
            </form>
          </section>

          {/* Photo Drop & Memory Collage */}
          <section className="sticker-card bg-gradient-to-br from-white to-sunny/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-brand-600" />
                <h2 className="font-black text-brand-900">📸 Photo Drop &amp; Scrapbook</h2>
              </div>
              <div className="flex gap-1.5">
                <button type="button" className="btn-secondary px-3 py-1.5 text-xs"
                  onClick={() => shareToWhatsApp(`🎉 MeetMate Memory: ${outing.title}\n📍 ${outing.place?.name || outing.meetingPoint}\n💬 ${note || 'What a squad hangout!'}`)}>
                  <Share2 className="h-3.5 w-3.5" /> WhatsApp
                </button>
                <button type="button" className="btn-secondary px-3 py-1.5 text-xs"
                  onClick={() => downloadShareCard({ title: outing.title, subtitle: note || `${goingCount} friends met up!`, badge: '📸 MEMORY CARD' })}
                  aria-label="Download memory card">
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <input className="input flex-1" placeholder="Optional caption..." value={caption} onChange={(e) => setCaption(e.target.value)} />
              <label className="btn-secondary cursor-pointer text-xs">
                📷 Upload photo
                <input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} disabled={saving} />
              </label>
            </div>

            {outing.photos?.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {outing.photos.map((ph) => (
                  <div key={ph.id} className="group relative overflow-hidden rounded-2xl border-2 border-white shadow">
                    <img src={ph.imageData} alt={ph.caption || 'Outing memory'} className="h-28 w-full object-cover" />
                    {ph.caption && <p className="truncate bg-white/90 px-2 py-1 text-[11px] font-bold text-slate-700">{ph.caption}</p>}
                    {(ph.userId === user.id) && (
                      <button type="button" onClick={() => deletePhoto(ph.id)} aria-label="Delete photo"
                        className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={saveScrapbook} className="mt-4 space-y-2 border-t border-brand-100 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-brand-800"><Sparkles className="h-4 w-4 text-amber-500" /> Highlight / Quote</div>
              <textarea className="input min-h-20" maxLength={280} placeholder="e.g., 'Nobody tell Sam we took the wrong exit twice 😂'"
                value={note} onChange={(e) => { setNote(e.target.value); setNoteSaved(false) }} />
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">{note.length}/280</span>
                <button type="submit" className="btn-primary text-xs" disabled={saving}>{saving ? 'Saving...' : noteSaved ? 'Saved! ✨' : 'Save memory'}</button>
              </div>
            </form>
          </section>

          {/* Outing Recap & Ratings */}
          <section className="sticker-card">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-brand-900">⭐ Outing Recap &amp; Ratings</h2>
              {outing.avgRatings && (
                <span className="rounded-full bg-sunny/80 px-3 py-1 text-xs font-black text-amber-900">
                  Place {outing.avgRatings.place}★ · Vibe {outing.avgRatings.vibe}★ ({outing.avgRatings.count})
                </span>
              )}
            </div>
            <form onSubmit={saveRating} className="mt-3 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                {[['placeScore', 'Place'], ['vibeScore', 'Vibe'], ['hostScore', 'Organiser']].map(([field, label]) => (
                  <div key={field} className="rounded-2xl bg-brand-50/50 p-2">
                    <p className="text-xs font-extrabold text-slate-600">{label}</p>
                    <div className="mt-1 flex justify-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" onClick={() => setRatingForm((r) => ({ ...r, [field]: n }))} aria-label={`${label} ${n} stars`}>
                          <Star className={`h-4 w-4 ${ratingForm[field] >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <input className="input" placeholder="Quick recap note (optional)..." value={ratingForm.comment} onChange={(e) => setRatingForm((r) => ({ ...r, comment: e.target.value }))} />
              <button type="submit" className="btn-secondary w-full text-xs" disabled={saving}>
                {ratingSaved ? 'Rating saved! ⭐' : 'Submit recap rating'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  )
}
