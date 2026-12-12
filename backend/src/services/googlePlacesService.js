const CATEGORY_TYPES = {
  all: ['cafe', 'restaurant', 'park', 'movie_theater', 'bowling_alley', 'shopping_mall', 'tourist_attraction'],
  cafe: ['cafe', 'coffee_shop'],
  food: ['restaurant', 'bakery', 'ice_cream_shop'],
  cinema: ['movie_theater', 'performing_arts_theater'],
  park: ['park', 'national_park', 'tourist_attraction'],
  games: ['bowling_alley', 'amusement_center', 'amusement_park'],
  shopping: ['shopping_mall', 'department_store'],
  culture: ['museum', 'art_gallery', 'historical_landmark'],
}

const PRICE_ESTIMATES = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 250,
  PRICE_LEVEL_MODERATE: 600,
  PRICE_LEVEL_EXPENSIVE: 1400,
  PRICE_LEVEL_VERY_EXPENSIVE: 2800,
}

function mapCategory(types = [], requested = 'all') {
  const set = new Set(types)
  if (set.has('cafe') || set.has('coffee_shop')) return { key: 'cafe', emoji: '☕', placeCategory: 'food' }
  if (set.has('restaurant') || set.has('bakery') || set.has('ice_cream_shop')) return { key: 'food', emoji: '🍜', placeCategory: 'food' }
  if (set.has('movie_theater') || set.has('performing_arts_theater')) return { key: 'cinema', emoji: '🎬', placeCategory: 'entertainment' }
  if (set.has('park') || set.has('national_park')) return { key: 'park', emoji: '🌳', placeCategory: 'outdoors' }
  if (set.has('bowling_alley') || set.has('amusement_center') || set.has('amusement_park')) return { key: 'games', emoji: '🎳', placeCategory: 'entertainment' }
  if (set.has('shopping_mall') || set.has('department_store')) return { key: 'shopping', emoji: '🛍️', placeCategory: 'shopping' }
  if (set.has('museum') || set.has('art_gallery') || set.has('historical_landmark')) return { key: 'culture', emoji: '🏛️', placeCategory: 'culture' }
  return { key: requested, emoji: '📍', placeCategory: 'other' }
}

const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.priceLevel',
  'places.types',
  'places.primaryTypeDisplayName',
  'places.googleMapsUri',
  'places.currentOpeningHours.openNow',
].join(',')

export function createGooglePlacesService({ apiKey, fetchImpl = globalThis.fetch }) {
  return {
    isConfigured() {
      return Boolean(apiKey && apiKey.trim())
    },

    async search({ query, latitude, longitude, radiusMeters = 5000, category = 'all' }) {
      if (!this.isConfigured()) {
        return { configured: false, places: [] }
      }

      const clampedRadius = Math.min(50000, Math.max(500, Number(radiusMeters) || 5000))
      const hasLocation = typeof latitude === 'number' && typeof longitude === 'number'
      const useText = Boolean(query && query.trim())

      const endpoint = useText
        ? 'https://places.googleapis.com/v1/places:searchText'
        : 'https://places.googleapis.com/v1/places:searchNearby'

      const body = useText
        ? {
            textQuery: query.trim(),
            maxResultCount: 20,
            ...(hasLocation ? { locationBias: { circle: { center: { latitude, longitude }, radius: clampedRadius } } } : {}),
          }
        : {
            includedTypes: CATEGORY_TYPES[category] || CATEGORY_TYPES.all,
            maxResultCount: 20,
            locationRestriction: {
              circle: { center: { latitude, longitude }, radius: clampedRadius },
            },
          }

      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey.trim(),
          'X-Goog-FieldMask': FIELD_MASK,
        },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        throw new Error(`Google Places error (${res.status}): ${errText.slice(0, 200)}`)
      }

      const data = await res.json()
      const places = (data.places ?? [])
        .filter((p) => p.location && typeof p.location.latitude === 'number')
        .map((p) => {
          const cat = mapCategory(p.types, category)
          return {
            id: `google-${p.id}`,
            googlePlaceId: p.id,
            name: p.displayName?.text || 'Unnamed place',
            address: p.formattedAddress || '',
            lat: p.location.latitude,
            lng: p.location.longitude,
            rating: p.rating ?? null,
            userRatingCount: p.userRatingCount ?? 0,
            priceLevel: p.priceLevel ?? null,
            estimatedCost: PRICE_ESTIMATES[p.priceLevel] ?? null,
            openNow: p.currentOpeningHours?.openNow ?? null,
            googleMapsUri: p.googleMapsUri || null,
            categoryKey: cat.key,
            categoryLabel: p.primaryTypeDisplayName?.text || cat.key,
            placeCategory: cat.placeCategory,
            emoji: cat.emoji,
            source: 'google',
          }
        })

      return { configured: true, places }
    },
  }
}

