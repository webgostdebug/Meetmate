export const GROUP_VIBES = {
  chill: {
    key: 'chill',
    label: 'Chill',
    emoji: '☕',
    badge: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--line)]',
    banner: 'bg-[#0F766E] text-white',
    tagline: 'Cozy cafés & low-pressure hangs',
  },
  adventure: {
    key: 'adventure',
    label: 'Adventure',
    emoji: '🏔️',
    badge: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--line)]',
    banner: 'bg-[#115E59] text-white',
    tagline: 'Road trips, hikes & spontaneous detours',
  },
  foodie: {
    key: 'foodie',
    label: 'Foodie',
    emoji: '🍜',
    badge: 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--line)]',
    banner: 'bg-[#9A3412] text-white',
    tagline: 'Hunt down the best bites in town',
  },
  chaos: {
    key: 'chaos',
    label: 'Chaos',
    emoji: '🎲',
    badge: 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--line)]',
    banner: 'bg-[#292524] text-white',
    tagline: 'Spin the wheel & let fate decide',
  },
}

export function getVibe(vibeKey) {
  return GROUP_VIBES[vibeKey] || GROUP_VIBES.chill
}
