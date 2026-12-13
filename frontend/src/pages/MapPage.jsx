import { useMemo, useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import { RefreshCw, Plus, Check, Search, ExternalLink } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Avatar from '../components/Avatar'
import { api, errorInfo } from '../services/api'
import { findBlendedMidpoint, roughHours, curvedArc, rankEqualDistanceSpots } from '../utils/geo'
import { fetchOsrmMinutes } from '../utils/osrm'
import { CHILL_CATEGORIES, fetchChillSpots, searchPhotonPlaces } from '../utils/overpass'
import { launchConfetti } from '../utils/confetti'

const pin = (emoji, bg, size = 38) =>
  L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 8%;transform:rotate(-45deg);background:${bg};display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,.25);border:3px solid #fff"><span style="transform:rotate(45deg);font-size:${Math.round(size * 0.48)}px">${emoji}</span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  })

const badgePin = (emoji) =>
  L.divIcon({
    className: '',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(15,118,110,.25);border:2px solid #0F766E;font-size:13px">${emoji}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })

const memberIcon = pin('🏠', '#0F766E')
const selectedSpotIcon = pin('⭐', '#F26B3A', 44)

function FitBounds({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length) map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [50, 50], maxZoom: 13 })
  }, [points, map])
  return null
}

const fmtHours = (h) => (h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`)
const travelEmoji = (km) => (km < 15 ? '🚲' : km < 120 ? '🚗' : '🚆')
const groupCatEmoji = { food: '🍜', outdoors: '🌳', entertainment: '🎬', culture: '🏛️', shopping: '🛍️', other: '🎯' }

function mapGroupPlaceCategory(cat) {
  if (cat === 'food') return 'food'
  if (cat === 'outdoors') return 'park'
  if (cat === 'entertainment') return 'cinema'
  if (cat === 'shopping') return 'shopping'
  if (cat === 'culture') return 'culture'
  return 'all'
}

export default function MapPage() {
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [allMembers, setAllMembers] = useState([])
  const [groupPlaces, setGroupPlaces] = useState([])
  const [osmSpots, setOsmSpots] = useState([])
  const [included, setIncluded] = useState(new Set())
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [osmSourceUsed, setOsmSourceUsed] = useState(false)
  const [radiusKm, setRadiusKm] = useState(5)
  const [fairness, setFairness] = useState(100)
  const [showRings, setShowRings] = useState(true)
  const [useOsrm, setUseOsrm] = useState(true)
  const [osrmMap, setOsrmMap] = useState({})
  const [selectedSpotId, setSelectedSpotId] = useState('')
  const [suggestedIds, setSuggestedIds] = useState(new Set())
  const [spotsLoading, setSpotsLoading] = useState(false)
  const [spotsNote, setSpotsNote] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)
  const [myPos, setMyPos] = useState(null)
  const [geoMsg, setGeoMsg] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/groups')
      .then(({ data }) => {
        setGroups(data.groups)
        setGroupId(data.groups[0]?.id || '')
      })
      .catch((err) => setError(errorInfo(err).message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!groupId) return undefined
    let active = true
    api.get(`/groups/${groupId}`)
      .then(({ data }) => {
        if (!active) return
        const members = data.group.members
          .filter((member) => Number.isFinite(member.user.latitude) && Number.isFinite(member.user.longitude))
          .map((member) => ({ id: member.userId, name: member.user.name, city: member.user.city || 'Home shared', lat: member.user.latitude, lng: member.user.longitude }))
        setAllMembers(members)
        setIncluded(new Set(members.map((member) => member.id)))
        setGroupPlaces(data.group.places
          .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude))
          .map((place) => ({
            id: place.id,
            name: place.name,
            address: place.address || 'Group suggestion',
            lat: place.latitude,
            lng: place.longitude,
            categoryKey: mapGroupPlaceCategory(place.category),
            categoryLabel: place.category,
            placeCategory: place.category,
            emoji: groupCatEmoji[place.category] || '🎯',
            source: 'group',
          })))
      })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
    return () => { active = false }
  }, [groupId])

  const people = useMemo(() => {
    const list = allMembers.filter((m) => included.has(m.id))
    return myPos ? [...list, { id: 'me', name: 'You (live)', city: 'Your location', ...myPos }] : list
  }, [allMembers, included, myPos])

  const fairZoneCenter = useMemo(() => findBlendedMidpoint(people, fairness / 100), [people, fairness])

  // Debounce search input (450ms) and require at least 3 chars before querying
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed.length > 0 && trimmed.length < 3) return undefined
    const timer = window.setTimeout(() => {
      setSubmittedQuery(trimmed)
      setSelectedSpotId('')
    }, 450)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  // Fetch live spots: Google Places if key is configured, otherwise Photon (search) / Overpass (nearby)
  useEffect(() => {
    const trimmed = submittedQuery.trim()
    if (!fairZoneCenter && trimmed.length < 3) return undefined
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setSpotsLoading(true)
      setSpotsNote('')
      try {
        const { data } = await api.get('/places/google', {
          params: {
            ...(trimmed.length >= 3 ? { query: trimmed } : {}),
            ...(fairZoneCenter ? { latitude: fairZoneCenter.lat, longitude: fairZoneCenter.lng } : {}),
            radiusMeters: Math.min(10000, radiusKm * 1000),
            category: categoryFilter,
          },
          signal: ctrl.signal,
        })
        if (data.configured) {
          setOsmSourceUsed(false)
          setOsmSpots(data.places)
          if (!data.places.length) setSpotsNote('No places found here—try another keyword or larger radius.')
        } else {
          setOsmSourceUsed(true)
          const spots = trimmed.length >= 3
            ? await searchPhotonPlaces(trimmed, fairZoneCenter, ctrl.signal)
            : fairZoneCenter
              ? await fetchChillSpots(fairZoneCenter, Math.min(10000, radiusKm * 1000), ctrl.signal)
              : []
          setOsmSpots(spots)
          if (!spots.length) setSpotsNote('No spots found here—try another keyword or larger radius.')
        }
      } catch (err) {
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          setSpotsNote(err.message || 'Search is busy, try again in a moment.')
        }
      } finally {
        setSpotsLoading(false)
      }
    }, 150)
    return () => { window.clearTimeout(timer); ctrl.abort() }
  }, [fairZoneCenter, radiusKm, categoryFilter, submittedQuery, refreshTick])

  const combinedSpots = useMemo(() => {
    const merged = [...groupPlaces, ...osmSpots]
    const filtered = categoryFilter === 'all'
      ? merged
      : merged.filter((s) => s.categoryKey === categoryFilter || s.placeCategory === categoryFilter)
    return rankEqualDistanceSpots(filtered, people)
  }, [groupPlaces, osmSpots, categoryFilter, people])

  const activeSpot = useMemo(() => {
    if (!combinedSpots.length) return null
    return combinedSpots.find((s) => s.id === selectedSpotId) || combinedSpots[0]
  }, [combinedSpots, selectedSpotId])

  // OSRM real road minutes to the currently selected chill spot
  useEffect(() => {
    if (!useOsrm || !activeSpot || !people.length) return undefined
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      fetchOsrmMinutes(people, activeSpot, ctrl.signal)
        .then((rows) => {
          if (!rows) return
          const next = {}
          for (const r of rows) if (r.minutes != null) next[r.id] = r.minutes
          setOsrmMap(next)
        })
        .catch(() => {})
    }, 350)
    return () => { window.clearTimeout(timer); ctrl.abort() }
  }, [useOsrm, activeSpot, people])

  const fitPoints = useMemo(() => {
    if (activeSpot) return [...people, activeSpot]
    if (fairZoneCenter) return [...people, fairZoneCenter]
    return people
  }, [people, activeSpot, fairZoneCenter])

  const toggle = (id) => {
    const next = new Set(included)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setIncluded(next)
  }

  const shareLocation = () => {
    if (!navigator.geolocation) return setGeoMsg('Your browser does not support location.')
    setGeoMsg('Asking your browser...')
    navigator.geolocation.getCurrentPosition(
      (pos) => { setMyPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGeoMsg('Using your location (only on this screen).') },
      () => setGeoMsg('Location was blocked. You can still use any home locations group members chose to share.'),
      { timeout: 10000 },
    )
  }

  const suggestSpotToGroup = async (spot) => {
    if (!groupId) return
    setError('')
    try {
      await api.post(`/groups/${groupId}/places`, {
        name: spot.name,
        address: spot.address,
        latitude: spot.lat,
        longitude: spot.lng,
        estimatedCost: spot.estimatedCost ?? null,
        category: spot.placeCategory || 'other',
      })
      setSuggestedIds((prev) => new Set([...prev, spot.id]))
      launchConfetti(28)
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  return (
    <>
      <PageHeader title="Chill & Fun Spots (Equal Distance)" subtitle="Discover real cafés, parks, movies, and arcades at an equal distance from everyone's house."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => setUseOsrm((v) => !v)}>
              {useOsrm ? 'Real Road Time' : 'Straight-line Est.'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setShowRings((r) => !r)}>
              {showRings ? 'Hide rings' : 'Show rings'}
            </button>
            <button className="btn-secondary" onClick={shareLocation}>Use my location</button>
          </div>
        } />

      {groups.length > 1 && (
        <label className="mb-4 block max-w-sm">
          <span className="label">Group</span>
          <select className="input" value={groupId} onChange={(event) => { setAllMembers([]); setGroupPlaces([]); setOsmSpots([]); setSelectedSpotId(''); setGroupId(event.target.value) }}>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
      )}
      {geoMsg && <p className="mb-3 text-sm font-semibold text-[var(--primary)]">{geoMsg}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]">{error}</p>}
      {loading ? <p className="text-sm font-semibold text-[var(--ink-muted)]">Loading groups...</p> : !groups.length
        ? <p className="card text-sm text-[var(--ink-muted)]">Create or join a group to view its shared home locations.</p>
        : !allMembers.length && !myPos
          ? <p className="mb-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--ink-muted)]">No one in this group has shared home coordinates yet. Add yours in Profile or click &quot;Use my location&quot;.</p>
          : null}

      {/* Search Places + Category Chips + Radius + Fairness Controls */}
      <div className="sticker-card mb-5 space-y-3">
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
          onSubmit={(e) => {
            e.preventDefault()
            const trimmed = searchQuery.trim()
            if (trimmed.length > 0 && trimmed.length < 3) {
              setSpotsNote('Type at least 3 characters to search.')
              return
            }
            setSubmittedQuery(trimmed)
            setSelectedSpotId('')
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              className="input pl-10"
              placeholder="Search live places (min 3 chars, e.g. rooftop cafe, bowling)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search live places"
            />
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="submit" className="btn-primary flex-1 text-xs sm:flex-none" disabled={spotsLoading}>Search</button>
            {(submittedQuery || searchQuery) && (
              <button type="button" onClick={() => { setSearchQuery(''); setSubmittedQuery('') }} className="btn-secondary text-xs">Clear</button>
            )}
          </div>
        </form>
        {searchQuery.trim().length > 0 && searchQuery.trim().length < 3 && (
          <p className="text-xs font-medium text-[var(--ink-muted)]">Type at least 3 characters to search.</p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          {CHILL_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => { setCategoryFilter(cat.key); setSelectedSpotId('') }}
              className={`rounded-full border px-3 py-1.5 text-center text-xs font-semibold transition ${
                categoryFilter === cat.key
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]'
              }`}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--line)] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="shrink-0 text-xs font-semibold text-[var(--ink)]">Equal-Distance Focus</span>
            <input type="range" min="0" max="100" step="10" value={fairness} onChange={(e) => setFairness(Number(e.target.value))} aria-label="Equal distance bias" className="h-2 min-w-0 flex-1 cursor-pointer accent-[var(--primary)]" />
          </div>
          <div className="flex items-center gap-2 sm:shrink-0">
            <select aria-label="Search radius" className="input flex-1 py-1.5 text-xs sm:w-auto sm:flex-none" value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
              <option value={3}>Within 3 km</option>
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
            </select>
            <button type="button" onClick={() => setRefreshTick((t) => t + 1)} disabled={spotsLoading || !fairZoneCenter} className="btn-secondary shrink-0 py-1.5 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${spotsLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="sticker-card meetmate-map p-2 lg:col-span-2">
          <div className="h-[400px] overflow-hidden rounded-2xl sm:h-[520px]" data-testid="map">
            <MapContainer center={[13, 78]} zoom={6} scrollWheelZoom className="h-full w-full">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <FitBounds points={fitPoints} />
              {fairZoneCenter && showRings && (
                <Circle
                  center={[fairZoneCenter.lat, fairZoneCenter.lng]}
                  radius={radiusKm * 1000}
                  pathOptions={{ color: '#0F766E', weight: 1.5, dashArray: '5 6', fillOpacity: 0.04 }}
                />
              )}
              {activeSpot && people.map((p) => {
                const arc = curvedArc(p, activeSpot)
                const midPoint = arc[Math.floor(arc.length / 2)]
                const dist = activeSpot.distances.find((d) => d.id === p.id)?.km ?? 0
                return (
                  <div key={`arc-${p.id}`}>
                    <Polyline positions={arc} pathOptions={{ color: '#0F766E', weight: 3, dashArray: '8 6', opacity: 0.85, className: 'meetmate-arc' }} />
                    <Marker position={midPoint} icon={badgePin(travelEmoji(dist))} interactive={false} />
                  </div>
                )
              })}
              {people.map((p) => (
                <Marker key={p.id} position={[p.lat, p.lng]} icon={memberIcon}>
                  <Popup><b>🏠 {p.name}</b><br />{p.city}</Popup>
                </Marker>
              ))}
              {combinedSpots.slice(0, 30).map((spot) => {
                const isSelected = activeSpot?.id === spot.id
                const icon = isSelected ? selectedSpotIcon : pin(spot.emoji, spot.source === 'group' ? '#0F766E' : '#115E59', 34)
                return (
                  <Marker
                    key={spot.id}
                    position={[spot.lat, spot.lng]}
                    icon={icon}
                    eventHandlers={{ click: () => setSelectedSpotId(spot.id) }}
                  >
                    <Popup>
                      <b>{spot.emoji} {spot.name}</b><br />
                      {spot.categoryLabel} · {spot.equalityScore}% equal<br />
                      Avg {spot.avgKm.toFixed(1)} km from everyone
                    </Popup>
                  </Marker>
                )
              })}
            </MapContainer>
          </div>
          <p className="px-3 py-2 text-xs font-medium text-[var(--ink-muted)]">🏠 friend&apos;s house · ⭐ selected chill spot · Data © OpenStreetMap contributors</p>
        </div>

        <div className="space-y-5">
          {/* Selected Spot Equal-Distance Breakdown */}
          <section className="sticker-card">
            <h2 className="font-display mb-2 text-lg font-semibold text-[var(--ink)]">Selected Hangout Spot</h2>
            {!activeSpot ? (
              <p className="text-sm font-medium text-[var(--ink-muted)]">
                {spotsLoading ? 'Finding chill spots equal distance from everyone...' : (spotsNote || 'Select friends with shared locations to discover equal-distance chill spots.')}
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary-hover)]">{activeSpot.emoji} {activeSpot.categoryLabel}</span>
                      {activeSpot.rating != null && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">⭐ {activeSpot.rating} ({activeSpot.userRatingCount})</span>
                      )}
                      {activeSpot.openNow != null && (
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${activeSpot.openNow ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'}`}>
                          {activeSpot.openNow ? 'Open now' : 'Closed'}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-1.5 text-lg font-semibold text-[var(--ink)]">{activeSpot.name}</h3>
                    <p className="text-xs font-medium text-[var(--ink-muted)]">{activeSpot.address}</p>
                    {activeSpot.googleMapsUri && (
                      <a href={activeSpot.googleMapsUri} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline">
                        Open in Google Maps <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <span className="rounded-xl bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)]">{activeSpot.equalityScore}% fair</span>
                </div>

                <ul className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3">
                  {activeSpot.distances.map((d) => (
                    <li key={d.id} className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]">
                      <span>🏠 {d.name.split(' ')[0]}</span>
                      <span>{d.km.toFixed(1)} km · {useOsrm && osrmMap[d.id] ? `${osrmMap[d.id]} min` : `~${fmtHours(roughHours(d.km))}`}</span>
                    </li>
                  ))}
                </ul>

                {(activeSpot.source === 'osm' || activeSpot.source === 'google') && (
                  <button
                    type="button"
                    disabled={suggestedIds.has(activeSpot.id)}
                    onClick={() => suggestSpotToGroup(activeSpot)}
                    className="btn-primary mt-3 w-full text-xs"
                  >
                    {suggestedIds.has(activeSpot.id) ? <><Check className="h-4 w-4" /> Suggested to group!</> : <><Plus className="h-4 w-4" /> Suggest this spot to group</>}
                  </button>
                )}
              </>
            )}
          </section>

          {/* Ranked Equal-Distance Chill Spots List */}
          <section className="sticker-card">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Top Equal-Distance Spots</h2>
              <span className="text-xs font-semibold text-[var(--ink-muted)]">{combinedSpots.length} found</span>
            </div>
            {spotsLoading && <p className="mb-2 text-xs font-semibold text-[var(--primary)]">Searching nearby cafés, parks, movies &amp; games...</p>}
            {spotsNote && !spotsLoading && <p className="mb-2 text-xs font-medium text-[var(--ink-muted)]">{spotsNote}</p>}
            {osmSourceUsed && combinedSpots.length > 0 && (
              <p className="mb-2 text-[11px] font-medium text-[var(--ink-muted)]">Data © OpenStreetMap contributors</p>
            )}
            <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {combinedSpots.slice(0, 15).map((spot) => {
                const selected = activeSpot?.id === spot.id
                return (
                  <li key={spot.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedSpotId(spot.id)}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${selected ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-2)]'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--ink)]">{spot.emoji} {spot.name}</span>
                        <span className="shrink-0 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary-hover)]">{spot.equalityScore}% equal</span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                        {spot.categoryLabel} · Avg {spot.avgKm.toFixed(1)} km · Spread {spot.spreadKm.toFixed(1)} km
                      </p>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Friend House Toggles */}
          <section className="sticker-card">
            <h2 className="font-display mb-3 text-lg font-semibold text-[var(--ink)]">Friends&apos; Houses</h2>
            {!allMembers.length && <p className="text-sm text-[var(--ink-muted)]">No member locations shared yet.</p>}
            <ul className="space-y-2">
              {allMembers.map((m) => (
                <li key={m.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl p-1.5 hover:bg-[var(--surface-2)]">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={included.has(m.id)} onChange={() => toggle(m.id)} />
                    <Avatar name={m.name} size="sm" />
                    <span className="flex-1 text-sm font-semibold text-[var(--ink)]">{m.name}<span className="block text-xs font-medium text-[var(--ink-muted)]">{m.city}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}
