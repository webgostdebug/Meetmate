export const CHILL_CATEGORIES = [
  { key: 'all', label: 'All Fun & Chill', emoji: '✨', placeCategory: 'other' },
  { key: 'cafe', label: 'Cafés & Tea', emoji: '☕', placeCategory: 'food' },
  { key: 'food', label: 'Food & Hangouts', emoji: '🍜', placeCategory: 'food' },
  { key: 'cinema', label: 'Movies & Shows', emoji: '🎬', placeCategory: 'entertainment' },
  { key: 'park', label: 'Parks & Chill', emoji: '🌳', placeCategory: 'outdoors' },
  { key: 'games', label: 'Games & Arcades', emoji: '🎳', placeCategory: 'entertainment' },
  { key: 'shopping', label: 'Malls & Shopping', emoji: '🛍️', placeCategory: 'shopping' },
  { key: 'culture', label: 'Culture & Sights', emoji: '🏛️', placeCategory: 'culture' },
]

const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]
const CACHE_KEY = 'meetmate_places_cache_v1'
const CACHE_TTL_MS = 15 * 60 * 1000 // 15 minutes
const memoryCache = new Map()

function readCache(key) {
  const now = Date.now()
  const mem = memoryCache.get(key)
  if (mem && mem.expiresAt > now) return mem.value
  if (mem) memoryCache.delete(key)

  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const store = JSON.parse(raw)
    const entry = store?.[key]
    if (entry && entry.expiresAt > now) {
      memoryCache.set(key, entry)
      return entry.value
    }
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
  return null
}

function writeCache(key, value) {
  const entry = { value, expiresAt: Date.now() + CACHE_TTL_MS }
  memoryCache.set(key, entry)
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY)
    const store = raw ? JSON.parse(raw) : {}
    const now = Date.now()
    for (const k of Object.keys(store)) {
      if (store[k]?.expiresAt <= now) delete store[k]
    }
    store[key] = entry
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(store))
  } catch {
    // Ignore quota/storage errors
  }
}

function classifyElement(tags = {}) {
  const amenity = tags.amenity || ''
  const leisure = tags.leisure || ''
  const shop = tags.shop || ''
  if (amenity === 'cafe' || tags.cuisine === 'coffee_shop') return { key: 'cafe', emoji: '☕', label: 'Café', placeCategory: 'food' }
  if (amenity === 'restaurant' || amenity === 'fast_food' || amenity === 'ice_cream') return { key: 'food', emoji: '🍜', label: 'Food', placeCategory: 'food' }
  if (amenity === 'cinema' || amenity === 'theatre') return { key: 'cinema', emoji: '🎬', label: 'Cinema', placeCategory: 'entertainment' }
  if (leisure === 'park' || leisure === 'garden' || leisure === 'viewpoint') return { key: 'park', emoji: '🌳', label: 'Park & Chill', placeCategory: 'outdoors' }
  if (leisure === 'bowling_alley' || leisure === 'amusement_arcade' || leisure === 'escape_game' || tags.sport === 'billiards') {
    return { key: 'games', emoji: '🎳', label: 'Games & Fun', placeCategory: 'entertainment' }
  }
  if (shop === 'mall' || shop === 'department_store') return { key: 'shopping', emoji: '🛍️', label: 'Mall', placeCategory: 'shopping' }
  return { key: 'culture', emoji: '🏛️', label: 'Culture', placeCategory: 'culture' }
}

function classifyPhoton(props = {}) {
  const key = props.osm_key
  const val = props.osm_value
  if (key === 'amenity' && val === 'cafe') return { key: 'cafe', emoji: '☕', label: 'Café', placeCategory: 'food' }
  if (key === 'amenity' && ['restaurant', 'fast_food', 'ice_cream', 'food_court'].includes(val)) return { key: 'food', emoji: '🍜', label: 'Food', placeCategory: 'food' }
  if (key === 'amenity' && ['cinema', 'theatre'].includes(val)) return { key: 'cinema', emoji: '🎬', label: 'Cinema', placeCategory: 'entertainment' }
  if (key === 'leisure' && ['park', 'garden'].includes(val)) return { key: 'park', emoji: '🌳', label: 'Park & Chill', placeCategory: 'outdoors' }
  if (key === 'leisure' && ['bowling_alley', 'amusement_arcade', 'escape_game'].includes(val)) return { key: 'games', emoji: '🎳', label: 'Games & Fun', placeCategory: 'entertainment' }
  if (key === 'shop' && ['mall', 'department_store'].includes(val)) return { key: 'shopping', emoji: '🛍️', label: 'Mall', placeCategory: 'shopping' }
  return { key: 'culture', emoji: '📍', label: val ? val.replace(/_/g, ' ') : 'Place', placeCategory: 'other' }
}

async function fetchOverpassWithRetry(query, signal) {
  let lastErr = null
  for (const url of OVERPASS_SERVERS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      })
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error('Search is busy, try again in a moment.')
        continue
      }
      if (!res.ok) throw new Error('Search is busy, try again in a moment.')
      return await res.json()
    } catch (err) {
      if (err.name === 'AbortError') throw err
      lastErr = err
    }
  }
  throw lastErr || new Error('Search is busy, try again in a moment.')
}

/**
 * Fetches real nearby chill/fun POIs around `center` using the free OpenStreetMap Overpass API.
 * Bounded to 3-10 km, cached for 15 minutes, with one retry on a backup Overpass server.
 */
export async function fetchChillSpots(center, radiusMeters = 5000, signal) {
  if (!center) return []
  const r = Math.min(10000, Math.max(3000, radiusMeters))
  const { lat, lng } = center
  const cacheKey = `overpass:${lat.toFixed(2)},${lng.toFixed(2)}:${r}`
  const cached = readCache(cacheKey)
  if (cached) return cached

  const query = `
[out:json][timeout:10];
(
  node["amenity"~"cafe|restaurant|cinema|theatre|ice_cream"](around:${r},${lat},${lng});
  node["leisure"~"park|bowling_alley|amusement_arcade|escape_game"](around:${r},${lat},${lng});
  node["shop"="mall"](around:${r},${lat},${lng});
  node["tourism"~"museum|attraction|viewpoint"](around:${r},${lat},${lng});
  way["leisure"="park"]["name"](around:${r},${lat},${lng});
  way["shop"="mall"]["name"](around:${r},${lat},${lng});
);
out center 40;
`.trim()

  const data = await fetchOverpassWithRetry(query, signal)
  const seen = new Set()
  const spots = []

  for (const el of data?.elements ?? []) {
    const name = el.tags?.name?.trim()
    const sLat = el.lat ?? el.center?.lat
    const sLng = el.lon ?? el.center?.lon
    if (!name || typeof sLat !== 'number' || typeof sLng !== 'number') continue
    const dedupeKey = `${name.toLowerCase()}-${sLat.toFixed(3)}-${sLng.toFixed(3)}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)

    const cat = classifyElement(el.tags)
    const addrParts = [el.tags?.['addr:street'], el.tags?.['addr:suburb'], el.tags?.['addr:city']].filter(Boolean)
    spots.push({
      id: `osm-${el.type}-${el.id}`,
      name,
      address: addrParts.join(', ') || el.tags?.['addr:full'] || cat.label,
      lat: sLat,
      lng: sLng,
      categoryKey: cat.key,
      categoryLabel: cat.label,
      placeCategory: cat.placeCategory,
      emoji: cat.emoji,
      source: 'osm',
    })
  }
  writeCache(cacheKey, spots)
  return spots
}

/**
 * Searches OpenStreetMap places by keyword via the free Photon API (no API key).
 * Requires at least 3 characters, caches for 15 minutes, and sends only query + coordinates.
 */
export async function searchPhotonPlaces(query, center = null, signal) {
  const q = String(query || '').trim()
  if (q.length < 3) return []

  const areaKey = center ? `${center.lat.toFixed(2)},${center.lng.toFixed(2)}` : 'global'
  const cacheKey = `photon:${q.toLowerCase()}:${areaKey}`
  const cached = readCache(cacheKey)
  if (cached) return cached

  const params = new URLSearchParams({ q, limit: '12' })
  if (center && typeof center.lat === 'number' && typeof center.lng === 'number') {
    params.set('lat', String(center.lat))
    params.set('lon', String(center.lng))
  }

  const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, { signal })
  if (res.status === 429 || !res.ok) {
    throw new Error('Search is busy, try again in a moment.')
  }

  const data = await res.json()
  const seen = new Set()
  const spots = []

  for (const feat of data?.features ?? []) {
    const props = feat?.properties || {}
    const coords = feat?.geometry?.coordinates
    if (!Array.isArray(coords) || coords.length < 2) continue
    const [sLng, sLat] = coords
    const name = props.name?.trim() || props.street?.trim()
    if (!name || typeof sLat !== 'number' || typeof sLng !== 'number') continue

    const dedupeKey = `${name.toLowerCase()}-${sLat.toFixed(3)}-${sLng.toFixed(3)}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)

    const cat = classifyPhoton(props)
    const address = [props.street, props.district, props.city, props.state].filter(Boolean).join(', ') || cat.label
    spots.push({
      id: `photon-${props.osm_type || 'n'}-${props.osm_id || dedupeKey}`,
      name,
      address,
      lat: sLat,
      lng: sLng,
      categoryKey: cat.key,
      categoryLabel: cat.label,
      placeCategory: cat.placeCategory,
      emoji: cat.emoji,
      googleMapsUri: `https://www.openstreetmap.org/?mlat=${sLat}&mlon=${sLng}#map=17/${sLat}/${sLng}`,
      source: 'osm',
    })
  }
  writeCache(cacheKey, spots)
  return spots
}
