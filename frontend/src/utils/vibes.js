export const GROUP_VIBES = {
  chill: {
    key: 'chill',
    label: 'Chill',
    emoji: '☕',
    badge: 'bg-[#ccfbf1] text-[#0f2f2b] border-[#5eead4]',
    banner: 'from-[#14b8a6] via-[#0d9488] to-[#34d399]',
    tagline: 'Cozy cafés & low-pressure hangs',
  },
  adventure: {
    key: 'adventure',
    label: 'Adventure',
    emoji: '🏔️',
    badge: 'bg-[#a7f3d0] text-[#0f2f2b] border-[#34d399]',
    banner: 'from-[#0d9488] via-[#10b981] to-[#8b5cf6]',
    tagline: 'Road trips, hikes & spontaneous detours',
  },
  foodie: {
    key: 'foodie',
    label: 'Foodie',
    emoji: '🍜',
    badge: 'bg-[#fde047]/80 text-[#0f2f2b] border-amber-300',
    banner: 'from-[#14b8a6] via-[#34d399] to-[#eab308]',
    tagline: 'Hunt down the best bites in town',
  },
  chaos: {
    key: 'chaos',
    label: 'Chaos',
    emoji: '🎲',
    badge: 'bg-[#ede9fe] text-[#4c1d95] border-[#c4b5fd]',
    banner: 'from-[#8b5cf6] via-[#14b8a6] to-[#34d399]',
    tagline: 'Spin the wheel & let fate decide',
  },
}

export function getVibe(vibeKey) {
  return GROUP_VIBES[vibeKey] || GROUP_VIBES.chill
}
