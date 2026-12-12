import { useMemo, useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import { RefreshCw, Plus, Check, Search, ExternalLink } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Avatar from '../components/Avatar'
import { api, errorInfo } from '../services/api'
import { findBlendedMidpoint, roughHours, curvedArc, rankEqualDistanceSpots } from '../utils/geo'
import { fetchOsrmMinutes } from '../utils/osrm'
import { CHILL_CATEGORIES, fetchChillSpots } from '../utils/overpass'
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
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(20,184,166,.28);border:2px solid #14b8a6;font-size:13px">${emoji}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })

const memberIcon = pin('🏠', '#14b8a6')
const selectedSpotIcon = pin('⭐', '#8b5cf6', 44)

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
  const [googleConfigured, setGoogleConfigured] = useState(true)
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

  // Fetch real chill/fun spots from Google Places API (falls back to Overpass if key is not configured)
  useEffect(() => {
    if (!fairZoneCenter && !submittedQuery.trim()) return undefined
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setSpotsLoading(true)
      setSpotsNote('')
      try {
        const { data } = await api.get('/places/google', {
          params: {
            ...(submittedQuery.trim() ? { query: submittedQuery.trim() } : {}),
            ...(fairZoneCenter ? { latitude: fairZoneCenter.lat, longitude: fairZoneCenter.lng } : {}),
            radiusMeters: radiusKm * 1000,
            category: categoryFilter,
          },
          signal: ctrl.signal,
        })
        setGoogleConfigured(Boolean(data.configured))
        if (data.configured) {
          setOsmSpots(data.places)
          if (!data.places.length) setSpotsNote('No Google Places found here—try another keyword or larger radius.')
        } else if (fairZoneCenter) {
          const fallback = await fetchChillSpots(fairZoneCenter, radiusKm * 1000, ctrl.signal)
          setOsmSpots(fallback)
          setSpotsNote('Google Places API key not set in backend/.env yet — showing OpenStreetMap spots meanwhile.')
        }
      } catch (err) {
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          setSpotsNote('Could not load live places right now. Showing your group places.')
        }
      } finally {
        setSpotsLoading(false)
      }
    }, 300)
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
      <PageHeader emoji="🗺️" title="Chill & Fun Spots (Equal Distance)" subtitle="Discover real cafés, parks, movies, and arcades at an equal distance from everyone's house."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => setUseOsrm((v) => !v)}>
              {useOsrm ? '🛣️ Real Road Time' : '📏 Straight-line Est.'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setShowRings((r) => !r)}>
              {showRings ? '🫧 Hide rings' : '🫧 Show rings'}
            </button>
            <button className="btn-secondary" onClick={shareLocation}>📡 Use my location</button>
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
      {geoMsg && <p className="mb-3 text-sm font-bold text-brand-700">{geoMsg}</p>}
      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}
      {loading ? <p className="text-sm font-bold text-slate-500">Loading groups...</p> : !groups.length
        ? <p className="card text-sm text-slate-600">Create or join a group to view its shared home locations.</p>
        : !allMembers.length && !myPos
          ? <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-slate-600">No one in this group has shared home coordinates yet. Add yours in Profile or click &quot;Use my location&quot;.</p>
          : null}

      {/* Search Google + Category Chips + Radius + Fairness Controls */}
      <div className="sticker-card mb-5 space-y-3">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => { e.preventDefault(); setSubmittedQuery(searchQuery); setSelectedSpotId('') }}
        >
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-10"
              placeholder="Search Google Places (e.g. rooftop cafe, bowling, park)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search Google Places"
            />
          </div>
          <button type="submit" className="btn-primary text-xs">Search Google</button>
          {submittedQuery && (
            <button type="button" onClick={() => { setSearchQuery(''); setSubmittedQuery('') }} className="btn-secondary text-xs">Clear</button>
          )}
        </form>

        {!googleConfigured && (
          <p className="rounded-2xl bg-sunny/60 px-3 py-2 text-xs font-bold text-amber-950">
            🔑 To search live Google Places, add <code className="rounded bg-white/80 px-1.5 py-0.5">GOOGLE_MAPS_API_KEY=&quot;your-key&quot;</code> to <code className="rounded bg-white/80 px-1.5 py-0.5">backend/.env</code> and restart the backend.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {CHILL_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => { setCategoryFilter(cat.key); setSelectedSpotId('') }}
              className={`rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                categoryFilter === cat.key
                  ? 'border-brand-600 bg-brand-500 text-white shadow'
                  : 'border-brand-100 bg-white text-slate-700 hover:bg-brand-50'
              }`}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-50 pt-3">
          <div className="flex flex-1 items-center gap-3 min-w-[220px]">
            <span className="text-xs font-black text-brand-800">⚖️ Equal-Distance Focus</span>
            <input type="range" min="0" max="100" step="10" value={fairness} onChange={(e) => setFairness(Number(e.target.value))} aria-label="Equal distance bias" className="h-2 flex-1 cursor-pointer accent-brand-600" />
          </div>
          <div className="flex items-center gap-2">
            <select aria-label="Search radius" className="input w-auto py-1.5 text-xs" value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
              <option value={3}>Within 3 km</option>
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={20}>Within 20 km</option>
            </select>
            <button type="button" onClick={() => setRefreshTick((t) => t + 1)} disabled={spotsLoading || !fairZoneCenter} className="btn-secondary py-1.5 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${spotsLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="sticker-card meetmate-map p-2 lg:col-span-2">
          <div className="h-[400px] overflow-hidden rounded-3xl sm:h-[520px]" data-testid="map">
            <MapContainer center={[13, 78]} zoom={6} scrollWheelZoom className="h-full w-full">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <FitBounds points={fitPoints} />
              {fairZoneCenter && showRings && (
                <Circle
                  center={[fairZoneCenter.lat, fairZoneCenter.lng]}
                  radius={radiusKm * 1000}
                  pathOptions={{ color: '#14b8a6', weight: 1.5, dashArray: '5 6', fillOpacity: 0.04 }}
                />
              )}
              {activeSpot && people.map((p) => {
                const arc = curvedArc(p, activeSpot)
                const midPoint = arc[Math.floor(arc.length / 2)]
                const dist = activeSpot.distances.find((d) => d.id === p.id)?.km ?? 0
                return (
                  <div key={`arc-${p.id}`}>
                    <Polyline positions={arc} pathOptions={{ color: '#14b8a6', weight: 3, dashArray: '8 6', opacity: 0.85, className: 'meetmate-arc' }} />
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
                const icon = isSelected ? selectedSpotIcon : pin(spot.emoji, spot.source === 'group' ? '#0d9488' : '#34d399', 34)
                return (
                  <Marker
                    key={spot.id}
                    position={[spot.lat, spot.lng]}
                    icon={icon}
                    eventHandlers={{ click: () => setSelectedSpotId(spot.id) }}
                  >
                    <Popup>
                      <b>{spot.emoji} {spot.name}</b><br />
                      {spot.categoryLabel} · ⚖️ {spot.equalityScore}% equal<br />
                      Avg {spot.avgKm.toFixed(1)} km from everyone
                    </Popup>
                  </Marker>
                )
              })}
            </MapContainer>
          </div>
          <p className="px-3 py-2 text-xs font-bold text-slate-400">🏠 friend&apos;s house · ⭐ selected chill spot · ☕🎬🌳 real places around the equal-distance zone</p>
        </div>

        <div className="space-y-5">
          {/* Selected Spot Equal-Distance Breakdown */}
          <section className="sticker-card">
            <h2 className="mb-2 font-black text-brand-900">⭐ Selected Hangout Spot</h2>
            {!activeSpot ? (
              <p className="text-sm font-bold text-slate-500">
                {spotsLoading ? 'Finding chill spots equal distance from everyone...' : (spotsNote || 'Select friends with shared locations to discover equal-distance chill spots.')}
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-extrabold text-brand-900">{activeSpot.emoji} {activeSpot.categoryLabel}</span>
                      {activeSpot.rating != null && (
                        <span className="rounded-full bg-sunny/80 px-2 py-0.5 text-[11px] font-black text-amber-900">⭐ {activeSpot.rating} ({activeSpot.userRatingCount})</span>
                      )}
                      {activeSpot.openNow != null && (
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${activeSpot.openNow ? 'bg-mint text-emerald-950' : 'bg-rose-100 text-rose-800'}`}>
                          {activeSpot.openNow ? 'Open now' : 'Closed'}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-black text-slate-900">{activeSpot.name}</h3>
                    <p className="text-xs font-semibold text-slate-500">{activeSpot.address}</p>
                    {activeSpot.googleMapsUri && (
                      <a href={activeSpot.googleMapsUri} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-brand-700 hover:underline">
                        Open in Google Maps <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <span className="rounded-2xl bg-sunny/80 px-2.5 py-1 text-xs font-black text-amber-900">⚖️ {activeSpot.equalityScore}% fair</span>
                </div>

                <ul className="mt-3 space-y-1.5 border-t border-brand-50 pt-3">
                  {activeSpot.distances.map((d) => (
                    <li key={d.id} className="flex items-center justify-between rounded-xl bg-brand-50/50 px-3 py-1.5 text-xs font-extrabold text-slate-700">
                      <span>🏠 {d.name.split(' ')[0]}</span>
                      <span>{d.km.toFixed(1)} km · {useOsrm && osrmMap[d.id] ? `🛣️ ${osrmMap[d.id]} min` : `~${fmtHours(roughHours(d.km))}`}</span>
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
              <h2 className="font-black text-brand-900">🎯 Top Equal-Distance Spots</h2>
              <span className="text-xs font-bold text-slate-400">{combinedSpots.length} found</span>
            </div>
            {spotsLoading && <p className="mb-2 text-xs font-bold text-brand-600">Searching nearby cafés, parks, movies &amp; games...</p>}
            {spotsNote && !spotsLoading && <p className="mb-2 text-xs font-semibold text-slate-500">{spotsNote}</p>}
            <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {combinedSpots.slice(0, 15).map((spot) => {
                const selected = activeSpot?.id === spot.id
                return (
                  <li key={spot.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedSpotId(spot.id)}
                      className={`w-full rounded-2xl border-2 p-2.5 text-left transition ${selected ? 'border-brand-500 bg-brand-50' : 'border-brand-50 bg-white hover:bg-brand-50/40'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-black text-slate-900">{spot.emoji} {spot.name}</span>
                        <span className="shrink-0 rounded-full bg-mint/70 px-2 py-0.5 text-[10px] font-black text-emerald-950">{spot.equalityScore}% equal</span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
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
            <h2 className="mb-3 font-black text-brand-900">🏠 Friends&apos; Houses</h2>
            {!allMembers.length && <p className="text-sm text-slate-500">No member locations shared yet.</p>}
            <ul className="space-y-2">
              {allMembers.map((m) => (
                <li key={m.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl p-1.5 hover:bg-brand-50">
                    <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={included.has(m.id)} onChange={() => toggle(m.id)} />
                    <Avatar name={m.name} size="sm" />
                    <span className="flex-1 text-sm font-extrabold text-slate-800">{m.name}<span className="block text-xs font-bold text-slate-400">{m.city}</span></span>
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
