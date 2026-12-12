/**
 * Queries the public OSRM Table API for real driving durations (in minutes)
 * from each person to a target point. Falls back gracefully if offline/blocked.
 */
export async function fetchOsrmMinutes(people, target, signal) {
  if (!people.length || !target) return null
  const coords = [...people.map((p) => `${p.lng},${p.lat}`), `${target.lng},${target.lat}`].join(';')
  const sources = people.map((_, i) => i).join(';')
  const dest = people.length
  const url = `https://router.project-osrm.org/table/v1/driving/${coords}?sources=${sources}&destinations=${dest}&annotations=duration`
  const res = await fetch(url, { signal })
  if (!res.ok) return null
  const data = await res.json()
  if (!data?.durations) return null
  return people.map((p, idx) => {
    const sec = data.durations[idx]?.[0]
    return {
      id: p.id,
      minutes: typeof sec === 'number' ? Math.max(1, Math.round(sec / 60)) : null,
    }
  })
}

