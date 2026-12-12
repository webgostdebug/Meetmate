const DECK = {
  chill: {
    dares: [
      'Order the weirdest drink on the menu for the person on your left ☕',
      'No checking work/study messages for the next 45 minutes 📵',
      'Give a 20-second dramatic Yelp review of your own drink 🎭',
      'Let the group pick your next playlist song 🎶',
    ],
    icebreakers: [
      'What tiny win happened to you this week? ✨',
      'If you had a free plane ticket tomorrow, where are we going? ✈️',
      'What is one comfort movie you never get tired of? 🎬',
      'Best ₹100 you ever spent? 💸',
    ],
  },
  adventure: {
    dares: [
      'Take a 0.5x wide-angle squad selfie right where you are 📸',
      'Lead the group to the nearest scenic spot without GPS for 3 minutes 🧭',
      'Do a 10-second victory pose on the highest curb/step nearby 🏔️',
      'Swap sunglasses or jackets with someone for the next photo 😎',
    ],
    icebreakers: [
      'Most spontaneous trip you have ever taken? 🚗',
      'Mountains forever or beaches forever? ⛰️🏖️',
      'What is one bucket-list place we should plan next? 🗺️',
      'Scariest or funniest travel detour story? 😅',
    ],
  },
  foodie: {
    dares: [
      'Everyone rates their dish 1–10 like a MasterChef judge 🍽️',
      'Try one bite of the spiciest item on the table 🌶️',
      'Name the dish you ordered in the fanciest accent possible 🥐',
      'Pick a surprise dessert for the table to split 🍨',
    ],
    icebreakers: [
      'Most controversial food opinion you stand by? 🍕',
      'One meal you could eat every day for a month? 🍜',
      'Street food stall vs. fancy rooftop—pick one forever? 🌮',
      'Weirdest food combo that actually slaps? 🤤',
    ],
  },
  chaos: {
    dares: [
      'Let the group send a harmless emoji to your last chat 👀',
      'Speak only in questions for the next 3 minutes ❓',
      'Spin the Treat Roulette wheel at the end of this hangout 🎰',
      'Reenact the funniest meme you sent this week 🤡',
    ],
    icebreakers: [
      'Who in this group would survive a zombie apocalypse first? 🧟',
      'What would our squad reality show be called? 📺',
      'Funniest group-chat misunderstanding of all time? 💬',
      'If we started a side hustle tomorrow, what would it be? 🚀',
    ],
  },
}

export function drawCard(vibeKey = 'chill', type = 'dares') {
  const vibeDeck = DECK[vibeKey] || DECK.chill
  const list = vibeDeck[type] || vibeDeck.dares
  return list[Math.floor(Math.random() * list.length)]
}

