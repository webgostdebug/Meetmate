// Geo helpers for MeetMate midpoint calculations (pure functions, no dependencies).

const R = 6371 // Earth radius in km
const toRad = (d) => (d * Math.PI) / 180

/** Great-circle distance in km between two {lat, lng} points. */
export function distanceKm(a, b) {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Simple geographic centre (average of 3D unit vectors). Good starting point. */
export function centroid(points) {
  let x = 0, y = 0, z = 0
  for (const p of points) {
    const lat = toRad(p.lat), lng = toRad(p.lng)
    x += Math.cos(lat) * Math.cos(lng)
    y += Math.cos(lat) * Math.sin(lng)
    z += Math.sin(lat)
  }
  const n = points.length
  x /= n; y /= n; z /= n
  return { lat: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI, lng: (Math.atan2(y, x) * 180) / Math.PI }
}

// Pattern search: walk to the point that minimises `cost`, shrinking the step when stuck.
function minimise(points, cost) {
  let best = centroid(points)
  let bestCost = cost(best)
  let step = 2 // degrees
  while (step > 0.0005) {
    let improved = false
    for (const [dLat, dLng] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const cand = { lat: best.lat + dLat * step, lng: best.lng + dLng * step }
      const c = cost(cand)
      if (c < bestCost - 1e-9) { best = cand; bestCost = c; improved = true }
    }
    if (!improved) step /= 2
  }
  return best
}

/**
 * Midpoint for a group.
 *  mode "total": minimises the TOTAL distance everyone travels (geometric median).
 *  mode "fair":  minimises the LONGEST trip any one person makes (so nobody is left far away).
 */
export function findMidpoint(points, mode = 'total') {
  if (points.length === 0) return null
  if (points.length === 1) return { ...points[0] }
  const cost = mode === 'fair'
    ? (c) => Math.max(...points.map((p) => distanceKm(c, p)))
    : (c) => points.reduce((s, p) => s + distanceKm(c, p), 0)
  return minimise(points, cost)
}

/**
 * Blended midpoint driven by `fairness` in [0, 1].
 *  0 = pure least total travel, 1 = pure fairest (shortest worst trip).
 */
export function findBlendedMidpoint(points, fairness = 1) {
  if (points.length === 0) return null
  if (points.length === 1) return { ...points[0] }
  const w = Math.max(0, Math.min(1, fairness))
  const cost = (c) => {
    const dists = points.map((p) => distanceKm(c, p))
    const maxDist = Math.max(...dists)
    const avgDist = dists.reduce((s, d) => s + d, 0) / dists.length
    return w * maxDist + (1 - w) * avgDist
  }
  return minimise(points, cost)
}

/** Smooth quadratic curve points between `from` and `to` for playful map arcs. */
export function curvedArc(from, to, steps = 20) {
  const latMid = (from.lat + to.lat) / 2
  const lngMid = (from.lng + to.lng) / 2
  const dLat = to.lat - from.lat
  const dLng = to.lng - from.lng
  const bend = 0.16
  const ctrlLat = latMid - dLng * bend
  const ctrlLng = lngMid + dLat * bend
  const coords = []
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const inv = 1 - t
    coords.push([
      inv * inv * from.lat + 2 * inv * t * ctrlLat + t * t * to.lat,
      inv * inv * from.lng + 2 * inv * t * ctrlLng + t * t * to.lng,
    ])
  }
  return coords
}

/** Distance from `centre` to each point, plus summary numbers. */
export function tripSummary(points, centre) {
  const trips = points.map((p) => ({ ...p, km: distanceKm(centre, p) }))
  const total = trips.reduce((s, t) => s + t.km, 0)
  return { trips, total, longest: Math.max(...trips.map((t) => t.km)), average: total / trips.length }
}

/** Rough travel time by road, assuming ~50 km/h average and a 1.3x road factor. */
export function roughHours(km) {
  return (km * 1.3) / 50
}

/** Item from `places` (each with lat/lng) closest to `centre`. */
export function nearestPlace(places, centre) {
  const withCoords = places.filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
  if (!withCoords.length) return null
  return withCoords.map((p) => ({ ...p, km: distanceKm(centre, p) })).sort((a, b) => a.km - b.km)[0]
}

/**
 * Ranks hangout spots by how EQUAL the distance is from every friend's house
 * (minimising both max-min spread and overall distance).
 */
export function rankEqualDistanceSpots(spots, people) {
  if (!people.length) return []
  return spots
    .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
    .map((spot) => {
      const distances = people.map((p) => ({
        id: p.id,
        name: p.name,
        km: distanceKm(p, spot),
      }))
      const kms = distances.map((d) => d.km)
      const maxKm = Math.max(...kms)
      const minKm = Math.min(...kms)
      const avgKm = kms.reduce((a, b) => a + b, 0) / kms.length
      const spreadKm = maxKm - minKm
      const equalityScore = maxKm === 0 ? 100 : Math.max(0, Math.round(100 * (1 - spreadKm / (maxKm + avgKm + 1))))
      const fairnessCost = spreadKm * 1.4 + avgKm
      return {
        ...spot,
        distances,
        maxKm,
        minKm,
        avgKm,
        spreadKm,
        equalityScore,
        fairnessCost,
      }
    })
    .sort((a, b) => a.fairnessCost - b.fairnessCost)
}
