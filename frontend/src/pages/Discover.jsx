import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapPin, Plus, Bookmark, Flame, ThumbsDown, Heart, RotateCcw, Trash2, Search, ExternalLink } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import { api, errorInfo } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { launchConfetti } from '../utils/confetti'
import { searchPhotonPlaces } from '../utils/overpass'

const initialForm = { name: '', address: '', estimatedCost: '', category: 'other', groupId: '', latitude: '', longitude: '', tags: [] }
const PLACE_TAGS = [
  ['veg_friendly', '🥗 Veg friendly'],
  ['alcohol_free', '🧃 Alcohol free'],
  ['wheelchair_accessible', '♿ Wheelchair access'],
  ['serves_alcohol', '🍺 Serves alcohol'],
  ['non_veg_only', '🍖 Non-veg only'],
  ['halal_friendly', '🌙 Halal friendly'],
  ['pet_friendly', '🐾 Pet friendly'],
]
const categoryEmoji = { food: '🍜', outdoors: '🏕️', entertainment: '🎬', culture: '🏛️', shopping: '🛍️', other: '📍' }

export default function Discover() {
  const { user } = useAuth()
  const [places, setPlaces] = useState([])
  const [groups, setGroups] = useState([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [maxCost, setMaxCost] = useState('')
  const [radiusKm, setRadiusKm] = useState('')
  const [location, setLocation] = useState(null)
  const [savedOnly, setSavedOnly] = useState(false)
  const [hideClashes, setHideClashes] = useState(false)
  const [mode, setMode] = useState('grid') // 'grid' | 'swipe'
  const [deckIndex, setDeckIndex] = useState(0)
  const [swipeDir, setSwipeDir] = useState(null) // 'left' | 'right' | null
  const [matchBanner, setMatchBanner] = useState(null)
  const [googleQuery, setGoogleQuery] = useState('')
  const [googleResults, setGoogleResults] = useState([])
  const [osmSourceUsed, setOsmSourceUsed] = useState(false)
  const [liveSearchNote, setLiveSearchNote] = useState('')
  const [googleSearching, setGoogleSearching] = useState(false)
  const liveAbortRef = useRef(null)
  const [targetGroupId, setTargetGroupId] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(initialForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadPlaces = useCallback(async () => {
    try {
      const { data } = await api.get('/places', { params: {
        search: query || undefined,
        category: category || undefined,
        maxCost: maxCost || undefined,
        savedOnly: savedOnly || undefined,
        ...(location ? { latitude: location.latitude, longitude: location.longitude, radiusKm: radiusKm || undefined } : {}),
      } })
      setPlaces(data.places)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setLoading(false)
    }
  }, [query, category, maxCost, location, radiusKm, savedOnly])

  useEffect(() => {
    api.get('/groups').then(({ data }) => {
      setGroups(data.groups)
      if (data.groups[0]) setTargetGroupId(data.groups[0].id)
    }).catch((err) => setError(errorInfo(err).message))
  }, [])
  useEffect(() => {
    let active = true
    api.get('/places', { params: {
      search: query || undefined,
      category: category || undefined,
      maxCost: maxCost || undefined,
      savedOnly: savedOnly || undefined,
      ...(location ? { latitude: location.latitude, longitude: location.longitude, radiusKm: radiusKm || undefined } : {}),
    } })
      .then(({ data }) => { if (active) setPlaces(data.places) })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query, category, maxCost, location, radiusKm, savedOnly])

  const add = async (event) => {
    event.preventDefault()
    setSaving(true); setError('')
    try {
      const payload = {
        name: form.name,
        address: form.address,
        estimatedCost: form.estimatedCost ? Number(form.estimatedCost) : null,
        category: form.category,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        tags: form.tags,
      }
      await api.post(`/groups/${form.groupId}/places`, payload)
      setForm(initialForm); setOpen(false); await loadPlaces()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const toggleSaved = async (place) => {
    setError('')
    try {
      await api.put(`/places/${place.id}/saved`, { saved: !place.saved })
      await loadPlaces()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const runLiveSearch = useCallback(async (rawQuery) => {
    const trimmed = rawQuery.trim()
    liveAbortRef.current?.abort()
    if (trimmed.length < 3) {
      setGoogleResults([])
      setLiveSearchNote(trimmed.length > 0 ? 'Type at least 3 characters to search.' : '')
      setGoogleSearching(false)
      return
    }

    const ctrl = new AbortController()
    liveAbortRef.current = ctrl
    setGoogleSearching(true)
    setLiveSearchNote('')
    try {
      const center = location ? { lat: location.latitude, lng: location.longitude } : null
      const { data } = await api.get('/places/google', {
        params: {
          query: trimmed,
          ...(center ? { latitude: center.lat, longitude: center.lng } : {}),
        },
        signal: ctrl.signal,
      })
      if (data.configured) {
        setOsmSourceUsed(false)
        const list = data.places ?? []
        setGoogleResults(list)
        if (!list.length) setLiveSearchNote('No places found for that search.')
      } else {
        setOsmSourceUsed(true)
        const list = await searchPhotonPlaces(trimmed, center, ctrl.signal)
        setGoogleResults(list)
        if (!list.length) setLiveSearchNote('No places found for that search.')
      }
    } catch (err) {
      if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
        setLiveSearchNote(err.message || 'Search is busy, try again in a moment.')
      }
    } finally {
      if (liveAbortRef.current === ctrl) setGoogleSearching(false)
    }
  }, [location])

  useEffect(() => {
    const trimmed = googleQuery.trim()
    if (trimmed.length < 3) return undefined
    const timer = window.setTimeout(() => {
      runLiveSearch(trimmed)
    }, 450)
    return () => window.clearTimeout(timer)
  }, [googleQuery, runLiveSearch])

  const handleLiveQueryChange = (value) => {
    setGoogleQuery(value)
    const trimmed = value.trim()
    if (trimmed.length < 3) {
      liveAbortRef.current?.abort()
      setGoogleResults([])
      setLiveSearchNote(trimmed.length > 0 ? 'Type at least 3 characters to search.' : '')
      setGoogleSearching(false)
    }
  }

  const searchGoogle = (event) => {
    event.preventDefault()
    runLiveSearch(googleQuery)
  }

  const importGooglePlace = async (gp) => {
    if (!targetGroupId) return
    setSaving(true); setError('')
    try {
      await api.post(`/groups/${targetGroupId}/places`, {
        name: gp.name,
        address: gp.address,
        latitude: gp.lat,
        longitude: gp.lng,
        estimatedCost: gp.estimatedCost,
        category: gp.placeCategory || 'other',
      })
      setGoogleResults((prev) => prev.filter((x) => x.id !== gp.id))
      launchConfetti(24)
      await loadPlaces()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const deletePlace = async (place) => {
    if (!window.confirm(`Delete "${place.name}"?`)) return
    setError('')
    try {
      await api.delete(`/places/${place.id}`)
      setPlaces((prev) => prev.filter((p) => p.id !== place.id))
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const swipe = async (place, liked) => {
    setError(''); setMatchBanner(null)
    if (mode === 'swipe') setSwipeDir(liked ? 'right' : 'left')
    try {
      const { data } = await api.put(`/places/${place.id}/swipe`, { liked })
      setPlaces((prev) => prev.map((p) => (p.id === place.id ? { ...p, mySwipe: liked, likesCount: data.likesCount, isSquadMatch: data.isSquadMatch } : p)))
      if (data.isSquadMatch) {
        launchConfetti(40)
        setMatchBanner({ name: place.name, likesCount: data.likesCount })
      }
      if (mode === 'swipe') {
        window.setTimeout(() => {
          setSwipeDir(null)
          setDeckIndex((idx) => idx + 1)
        }, 220)
      } else {
        setDeckIndex((idx) => idx + 1)
      }
    } catch (err) {
      setSwipeDir(null)
      setError(errorInfo(err).message)
    }
  }

  const useNearby = () => {
    if (!navigator.geolocation) {
      setError('This browser does not support location access.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setLocation({ latitude: coords.latitude, longitude: coords.longitude }); setError('') },
      () => setError('Could not access your location. You can still search by name, category, or budget.'),
      { timeout: 10000 },
    )
  }

  const visiblePlaces = useMemo(
    () => (hideClashes ? places.filter((p) => !(p.clashWarnings?.length)) : places),
    [places, hideClashes],
  )
  const deckCard = visiblePlaces[deckIndex] || null
  const squadMatches = useMemo(() => visiblePlaces.filter((p) => p.isSquadMatch), [visiblePlaces])

  return (
    <>
      <PageHeader title="Discover" subtitle="Swipe on places with your squad or filter the full list."
        action={
          <div className="flex flex-wrap gap-2">
            <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--surface)] p-1">
              <button type="button" onClick={() => setMode('grid')} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${mode === 'grid' ? 'bg-[var(--primary)] text-white' : 'text-[var(--ink-muted)]'}`}>Grid</button>
              <button type="button" onClick={() => { setMode('swipe'); setDeckIndex(0) }} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${mode === 'swipe' ? 'bg-[var(--accent)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'}`}>Swipe Deck</button>
            </div>
            <button className="btn-primary" onClick={() => setOpen(true)} disabled={!groups.length}><Plus className="h-4 w-4" /> Add place</button>
          </div>
        } />

      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]">{error}</p>}

      {/* Live Places Search (Google if configured, otherwise Photon/OSM) */}
      <section className="sticker-card mb-5">
        <form onSubmit={searchGoogle} className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              className="input pl-10"
              placeholder="Search live places (min 3 chars, e.g. board game cafe, bowling, biryani)..."
              value={googleQuery}
              onChange={(e) => handleLiveQueryChange(e.target.value)}
              aria-label="Search live places"
            />
          </div>
          {groups.length > 0 && (
            <select aria-label="Target group for import" className="input w-auto text-xs" value={targetGroupId} onChange={(e) => setTargetGroupId(e.target.value)}>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          )}
          <button type="submit" className="btn-primary text-xs" disabled={googleSearching || googleQuery.trim().length < 3}>
            {googleSearching ? 'Searching...' : 'Search'}
          </button>
        </form>
        {liveSearchNote && (
          <p className="mt-2 text-xs font-medium text-[var(--ink-muted)]">{liveSearchNote}</p>
        )}
        {googleResults.length > 0 && (
          <>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {googleResults.slice(0, 6).map((gp) => (
                <div key={gp.id} className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[var(--ink)]">{gp.emoji} {gp.name}</span>
                    {gp.rating != null && <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">⭐ {gp.rating}</span>}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[var(--ink-muted)]">{gp.address}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    {gp.googleMapsUri ? (
                      <a href={gp.googleMapsUri} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline">
                        Maps <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : <span />}
                    <button type="button" disabled={saving || !targetGroupId} onClick={() => importGooglePlace(gp)} className="btn-secondary px-3 py-1 text-xs">
                      + Add to group
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {osmSourceUsed && (
              <p className="mt-2 text-[11px] font-medium text-[var(--ink-muted)]">Data © OpenStreetMap contributors</p>
            )}
          </>
        )}
      </section>

      {matchBanner && (
        <div className="animate-pop mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-5 py-3.5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-ink)]">It&apos;s a Squad Match!</p>
            <p className="font-display font-semibold text-[var(--ink)]">{matchBanner.name} has {matchBanner.likesCount} squad likes!</p>
          </div>
          <button type="button" onClick={() => setMatchBanner(null)} className="text-xs font-semibold text-[var(--ink-muted)]">Dismiss</button>
        </div>
      )}

      {squadMatches.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-[var(--accent-ink)]"><Flame className="h-4 w-4" /> Squad Matches:</span>
          {squadMatches.map((m) => (
            <span key={m.id} className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)]">
              {categoryEmoji[m.category] || '📍'} {m.name} ({m.likesCount}❤️)
            </span>
          ))}
        </div>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <input className="input" placeholder="Search places..." value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search places" />
        <select className="input" aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>{['food', 'outdoors', 'entertainment', 'culture', 'shopping', 'other'].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
        <input className="input" type="number" min="0" placeholder="Max budget (₹)" value={maxCost} onChange={(event) => setMaxCost(event.target.value)} aria-label="Maximum budget" />
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button className="btn-secondary" onClick={useNearby}>{location ? 'Location enabled' : 'Find near me'}</button>
        <select className="input w-auto" aria-label="Distance radius" value={radiusKm} disabled={!location} onChange={(event) => setRadiusKm(event.target.value)}>
          <option value="">Any distance</option><option value="10">Within 10 km</option><option value="25">Within 25 km</option><option value="50">Within 50 km</option><option value="100">Within 100 km</option>
        </select>
        <button className={`btn-secondary ${savedOnly ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : ''}`} aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>Saved places</button>
        <button className={`btn-secondary ${hideClashes ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : ''}`} aria-pressed={hideClashes} onClick={() => setHideClashes(!hideClashes)}>Hide dealbreaker clashes</button>
      </div>

      {loading ? <p className="text-sm font-semibold text-[var(--ink-muted)]">Loading places...</p> : !visiblePlaces.length ? (
        <div className="card text-sm text-[var(--ink-muted)]">No matching places yet. Add a suggestion for one of your groups.</div>
      ) : mode === 'swipe' ? (
        <div className="mx-auto max-w-md py-4">
          {deckCard ? (
            <div
              key={deckCard.id}
              className={`sticker-card animate-pop relative overflow-hidden p-6 transition-all duration-200 ease-out ${
                swipeDir === 'right'
                  ? 'translate-x-24 rotate-12 opacity-0'
                  : swipeDir === 'left'
                    ? '-translate-x-24 -rotate-12 opacity-0'
                    : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-hover)]">{deckCard.group.name}</span>
                <span className="text-xs font-semibold text-[var(--ink-muted)]">{deckIndex + 1} / {visiblePlaces.length}</span>
              </div>
              <div className="my-5 flex h-28 items-center justify-center rounded-2xl bg-[var(--surface-2)] text-6xl">
                {categoryEmoji[deckCard.category] || '📍'}
              </div>
              <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">{deckCard.name}</h2>
              <p className="mt-1 text-sm font-medium text-[var(--ink-muted)]">{deckCard.address || 'Address not provided'}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-[var(--ink)]">{deckCard.estimatedCost == null ? 'Budget TBD' : `Est. ₹${deckCard.estimatedCost}`}</span>
                <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-[var(--primary-hover)] capitalize">{deckCard.category}</span>
                {deckCard.likesCount > 0 && <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[var(--accent-ink)]">❤️ {deckCard.likesCount} squad likes</span>}
              </div>
              <p className="mt-3 text-xs font-medium text-[var(--ink-muted)]">Suggested by {deckCard.user.name}</p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => swipe(deckCard, false)} className="btn-squishy border-[var(--line)] bg-[var(--surface-2)] py-3.5 text-[var(--ink)] hover:opacity-90">
                  <ThumbsDown className="h-5 w-5" /> Pass
                </button>
                <button type="button" onClick={() => swipe(deckCard, true)} className="btn-squishy border-[var(--primary)] bg-[var(--primary)] py-3.5 text-white hover:bg-[var(--primary-hover)]">
                  <Heart className="h-5 w-5 fill-current" /> Vibe!
                </button>
              </div>
            </div>
          ) : (
            <div className="sticker-card py-10 text-center">
              <p className="text-4xl">🏁</p>
              <h2 className="font-display mt-2 text-xl font-semibold text-[var(--ink)]">You swiped through every spot!</h2>
              <p className="mt-1 text-sm font-medium text-[var(--ink-muted)]">Check out your Squad Matches above or reshuffle the deck.</p>
              <button type="button" onClick={() => setDeckIndex(0)} className="btn-primary mt-5"><RotateCcw className="h-4 w-4" /> Reshuffle deck</button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visiblePlaces.map((place, idx) => (
            <div key={place.id} className="sticker-card animate-pop group transition hover:-translate-y-0.5" style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}>
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-2)] text-xl">
                  {categoryEmoji[place.category] || <MapPin className="h-5 w-5 text-[var(--primary)]" />}
                </span>
                <div className="flex items-center gap-1.5">
                  {place.isSquadMatch && (
                    <span className="rubber-stamp border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent-ink)]">Match</span>
                  )}
                  <button aria-label={place.saved ? 'Remove from saved places' : 'Save place'} aria-pressed={place.saved} onClick={() => toggleSaved(place)}
                    className={`rounded-full p-2 ${place.saved ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'bg-[var(--surface-2)] text-[var(--ink-muted)]'}`}><Bookmark className="h-4 w-4" /></button>
                  {place.suggestedBy === user.id && (
                    <button type="button" onClick={() => deletePlace(place)} aria-label={`Delete ${place.name}`} className="rounded-full p-2 text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <h3 className="font-display mt-3 font-semibold text-[var(--ink)]">{place.name}</h3>
              <p className="text-sm text-[var(--ink-muted)]">{place.address || 'No address provided'}</p>
              <p className="mt-3 text-sm font-medium text-[var(--ink-muted)]">{place.estimatedCost == null ? 'Cost not set' : `Est. ₹${place.estimatedCost}`} · {place.category} · {place.group.name}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {place.avgRating != null && (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">⭐ {place.avgRating} ({place.ratingCount})</span>
                )}
                {place.budgetComfort && (
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${place.budgetComfort.fitsAll ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--warning-soft)] text-[var(--warning)]'}`}>
                    {place.budgetComfort.fitsAll ? 'Fits everyone' : `${place.budgetComfort.stretchingCount} stretching`}
                  </span>
                )}
                {place.clashWarnings?.map((w) => (
                  <span key={w} className="rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--danger)]">{w}</span>
                ))}
              </div>
              {place.distanceKm != null && <p className="mt-1 text-xs text-[var(--ink-muted)]">{place.distanceKm} km away</p>}
              <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-3">
                <p className="text-xs text-[var(--ink-muted)]">By {place.user.name}</p>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => swipe(place, false)} aria-label={`Pass ${place.name}`}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${place.mySwipe === false ? 'border-[var(--ink-muted)] bg-[var(--surface-2)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--ink-muted)] hover:bg-[var(--surface-2)]'}`}>👎</button>
                  <button type="button" onClick={() => swipe(place, true)} aria-label={`Like ${place.name}`}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${place.mySwipe === true ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--line)] text-[var(--ink-muted)] hover:bg-[var(--surface-2)]'}`}>❤️ {place.likesCount || 0}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add a place">
        <form onSubmit={add} className="space-y-4">
          <label className="block"><span className="label">Group</span><select className="input" required value={form.groupId} onChange={(event) => setForm({ ...form, groupId: event.target.value })}>
            <option value="">Choose a group</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select></label>
          <FormField id="pname" label="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          <FormField id="paddr" label="Address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          <label className="block"><span className="label">Category</span><select className="input" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
            {['food', 'outdoors', 'entertainment', 'culture', 'shopping', 'other'].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
          </select></label>
          <FormField id="pcost" label="Estimated cost (₹)" type="number" min="0" value={form.estimatedCost} onChange={(event) => setForm({ ...form, estimatedCost: event.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <FormField id="plat" label="Latitude (optional)" type="number" step="any" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })} />
            <FormField id="plng" label="Longitude (optional)" type="number" step="any" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })} />
          </div>
          <div>
            <span className="label">Dietary &amp; access tags</span>
            <div className="flex flex-wrap gap-1.5">
              {PLACE_TAGS.map(([key, label]) => {
                const active = form.tags.includes(key)
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, tags: active ? f.tags.filter((t) => t !== key) : [...f.tags, key] }))}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${active ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]'}`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
          <button className="btn-primary w-full" disabled={saving || !groups.length}>{saving ? 'Adding...' : 'Add place'}</button>
        </form>
      </Modal>
    </>
  )
}
