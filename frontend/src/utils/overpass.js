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

function classifyElement(tags = {}) {
  if (tags.amenity === 'cafe' || tags.cuisine === 'coffee_shop') return { key: 'cafe', emoji: '☕', label: 'Café', placeCategory: 'food' }
  if (tags.amenity === 'restaurant' || tags.amenity === 'fast_food' || tags.amenity === 'ice_cream') return { key: 'food', emoji: '🍜', label: 'Food', placeCategory: 'food' }
  if (tags.amenity === 'cinema' || tags.amenity === 'theatre') return { key: 'cinema', emoji: '🎬', label: 'Cinema', placeCategory: 'entertainment' }
  if (tags.leisure === 'park' || tags.leisure === 'garden' || tags.leisure === 'viewpoint') return { key: 'park', emoji: '🌳', label: 'Park & Chill', placeCategory: 'outdoors' }
  if (tags.leisure === 'bowling_alley' || tags.leisure === 'amusement_arcade' || tags.leisure === 'escape_game' || tags.sport === 'billiards') {
    return { key: 'games', emoji: '🎳', label: 'Games & Fun', placeCategory: 'entertainment' }
  }
  if (tags.shop === 'mall' || tags.shop === 'department_store') return { key: 'shopping', emoji: '🛍️', label: 'Mall', placeCategory: 'shopping' }
  return { key: 'culture', emoji: '🏛️', label: 'Culture', placeCategory: 'culture' }
}

/**
 * Fetches real nearby chill/fun POIs around `center` using the free OpenStreetMap Overpass API.
 */
export async function fetchChillSpots(center, radiusMeters = 5000, signal) {
  if (!center) return []
  const r = Math.min(20000, Math.max(1500, radiusMeters))
  const { lat, lng } = center
  const query = `
[out:json][timeout:12];
(
  node["amenity"~"cafe|restaurant|cinema|theatre|ice_cream"](around:${r},${lat},${lng});
  node["leisure"~"park|bowling_alley|amusement_arcade|escape_game"](around:${r},${lat},${lng});
  node["shop"="mall"](around:${r},${lat},${lng});
  node["tourism"~"museum|attraction|viewpoint"](around:${r},${lat},${lng});
  way["leisure"="park"]["name"](around:${r},${lat},${lng});
  way["shop"="mall"]["name"](around:${r},${lat},${lng});
);
out center 45;
`.trim()

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(query)}`,
    signal,
  })
  if (!res.ok) throw new Error('Could not reach OpenStreetMap spots right now.')
  const data = await res.json()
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
  return spots
}

