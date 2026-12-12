import { Link } from 'react-router-dom'

const features = [
  { e: '👯', c: 'bg-sunny', title: 'Squad vibes & awards', text: 'Pick a Chill, Adventure, Foodie, or Chaos vibe and earn playful squad awards.' },
  { e: '🎡', c: 'bg-peach', title: 'Spin-the-wheel & vetos', text: 'Break poll deadlocks with a tie-breaker wheel, emoji stickers, and Golden Vetos.' },
  { e: '🔥', c: 'bg-mint', title: 'Squad swipe deck', text: 'Swipe right on hangout spots with friends and celebrate instant Squad Matches.' },
  { e: '🗺️', c: 'bg-sky-soft', title: 'Fairness equalizer map', text: 'Slide between fair and shortest travel, view curved arcs & crown the Road Warrior.' },
  { e: '🎟️', c: 'bg-brand-200', title: 'Boarding pass & radar', text: 'Live 1-tap arrival status, Bring-List Bingo, and outing scrapbook memories.' },
  { e: '🎰', c: 'bg-sunny', title: 'Splits & Treat Roulette', text: 'Split bills evenly to the rupee—or spin Treat Roulette for coffee rounds.' },
]
const steps = [['👯', 'Create a group'], ['💌', 'Invite friends'], ['🗳️', 'Vote on plans'], ['🥳', 'Meet up!']]

export default function Landing() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-sunny px-4 py-1.5 text-sm font-extrabold text-amber-900">✨ For friends who live far apart</span>
            <h1 className="mt-5 text-5xl font-black leading-[1.05] tracking-tight text-brand-900 sm:text-6xl">
              Less chatting.<br />
              <span className="bg-gradient-to-r from-brand-600 to-indigo-accent bg-clip-text text-transparent">More meeting.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg font-semibold text-slate-600">
              Stop the endless "where should we go?" group chat. Vote, find the fairest meeting spot on the map, and just show up. 🎈
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="btn-primary px-8 py-3.5 text-base">Start planning 🚀</Link>
              <Link to="/login" className="btn-secondary px-8 py-3.5 text-base">I have an account</Link>
            </div>
          </div>

          <div className="relative mx-auto h-80 w-full max-w-md sm:h-96">
            <div className="floaty absolute left-0 top-4 w-56 rounded-3xl bg-white p-4 shadow-xl" style={{ '--r': '-6deg' }}>
              <p className="text-xs font-extrabold text-brand-600">🗳️ POLL</p>
              <p className="mt-1 font-black text-slate-900">Which weekend?</p>
              <div className="mt-3 space-y-2">
                <div className="rounded-full bg-brand-100 px-3 py-1.5 text-xs font-extrabold text-brand-800">Dec 19-20 · 3 votes</div>
                <div className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500">Dec 26-27 · 1 vote</div>
              </div>
            </div>
            <div className="floaty absolute right-0 top-24 w-56 rounded-3xl bg-gradient-to-br from-brand-500 to-indigo-accent p-4 text-white shadow-xl" style={{ '--r': '5deg', animationDelay: '1s' }}>
              <p className="text-xs font-extrabold opacity-90">📍 MIDPOINT</p>
              <p className="mt-1 text-lg font-black">Vellore</p>
              <p className="text-xs font-bold opacity-90">~110 km from everyone</p>
            </div>
            <div className="floaty absolute bottom-0 left-10 w-60 rounded-3xl bg-white p-4 shadow-xl" style={{ '--r': '-3deg', animationDelay: '2s' }}>
              <p className="text-xs font-extrabold text-emerald-600">🎉 OUTING CONFIRMED</p>
              <p className="mt-1 font-black text-slate-900">Yelagiri Weekend</p>
              <p className="text-xs font-bold text-slate-500">4 of 5 going 🙌</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-center text-4xl font-black tracking-tight text-brand-900">Everything your squad needs</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ e, c, title, text }) => (
            <div key={title} className="card transition hover:-translate-y-1 hover:shadow-xl">
              <span className={`flex h-14 w-14 -rotate-3 items-center justify-center rounded-3xl text-3xl ${c}`}>{e}</span>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900">{title}</h3>
              <p className="mt-1 text-sm font-semibold text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-center text-4xl font-black tracking-tight text-brand-900">Easy as 1-2-3-4</h2>
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([e, s], i) => (
              <li key={s} className="card text-center">
                <span className="text-5xl">{e}</span>
                <p className="mt-3 text-xs font-black text-brand-500">STEP {i + 1}</p>
                <p className="font-extrabold text-slate-900">{s}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
