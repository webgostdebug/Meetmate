import { Link } from 'react-router-dom'
import { MapPin, Check, Vote, Ticket, Receipt } from 'lucide-react'

const steps = [
  { num: '01', title: 'Start a group', text: 'Create a private space for your friends and share an invite link.' },
  { num: '02', title: 'Vote on time & place', text: 'Run quick polls or spin the tie-breaker wheel instead of arguing in chat.' },
  { num: '03', title: 'Meet in the middle', text: 'Find chill spots at an equal distance from everyone’s home.' },
  { num: '04', title: 'Show up & settle up', text: 'Use your boarding pass, live arrival chips, and itemized bill splits.' },
]

export default function Landing() {
  return (
    <>
      {/* Editorial Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-ink)]">
            Group Hangout Planner
          </p>
          <h1 className="font-display mt-3 text-4xl font-semibold leading-[1.06] tracking-tight text-[var(--ink)] sm:text-6xl">
            Less chatting.<br />More meeting.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
            Stop letting weekend plans die in endless group chat threads. Poll your friends, pick a spot equally fair for everyone, and turn up with a real boarding pass.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-6 py-3">Start planning</Link>
            <Link to="/login" className="btn-secondary px-6 py-3">Log in</Link>
          </div>
        </div>

        {/* Composed UI Collage (static, layered editorial pieces) */}
        <div className="relative mx-auto w-full max-w-md lg:col-span-6">
          <div className="ticket-card p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex w-11 flex-col items-center rounded-xl border border-[var(--line)] bg-[var(--surface-2)] py-1 text-center">
                  <span className="text-[10px] font-semibold uppercase text-[var(--accent-ink)]">DEC</span>
                  <span className="font-display text-lg font-semibold leading-tight text-[var(--ink)]">19</span>
                </div>
                <div>
                  <p className="text-xs font-medium text-[var(--ink-muted)]">Sunday Brunch Club</p>
                  <p className="font-display text-lg font-semibold text-[var(--ink)]">Yelagiri Weekend</p>
                </div>
              </div>
              <span className="rubber-stamp border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]">Confirmed</span>
            </div>
            <div className="ticket-tear" />
            <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
              <span>4 of 5 going</span>
              <span className="font-semibold text-[var(--primary)]">80%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div className="h-full w-4/5 rounded-full bg-[var(--primary)]" />
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">Weekend Poll</p>
              <p className="font-display mt-1 text-base font-semibold text-[var(--ink)]">Which spot?</p>
              <div className="mt-3 space-y-2 text-xs">
                <div className="relative overflow-hidden rounded-lg border border-[var(--primary)] bg-[var(--primary-soft)] px-3 py-2 font-semibold text-[var(--primary)]">
                  <span className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" strokeWidth={2} /> Roast &amp; Reed</span>
                    <span>75%</span>
                  </span>
                </div>
                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-[var(--ink-muted)]">
                  <span className="flex items-center justify-between"><span>Lakeview Park</span><span>25%</span></span>
                </div>
              </div>
            </div>

            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">Equal Distance</p>
              <p className="font-display mt-1 text-base font-semibold text-[var(--ink)]">Vellore Centre</p>
              <div className="mt-3 flex h-20 items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--primary)] border border-[var(--line)]"><MapPin className="h-3.5 w-3.5" strokeWidth={1.75} /></span>
                <span className="h-px flex-1 border-t border-dashed border-[var(--ink-muted)] mx-1.5" />
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[#1C1917]"><MapPin className="h-4 w-4" strokeWidth={2} /></span>
                <span className="h-px flex-1 border-t border-dashed border-[var(--ink-muted)] mx-1.5" />
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--primary)] border border-[var(--line)]"><MapPin className="h-3.5 w-3.5" strokeWidth={1.75} /></span>
              </div>
              <p className="mt-2 text-xs text-[var(--ink-muted)]">~18 min drive for everyone</p>
            </div>
          </div>
        </div>
      </section>

      {/* Alternating Editorial Features */}
      <section id="features" className="mx-auto max-w-5xl border-t border-[var(--line)] px-4 py-16 sm:px-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-ink)]">Inside MeetMate</p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            Built to get plans out of the chat
          </h2>
        </div>

        <div className="mt-12 space-y-12">
          {/* Feature 1 */}
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                <Vote className="h-4 w-4" strokeWidth={1.75} /> Polls &amp; Tie-Breaker
              </span>
              <h3 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)]">Decide together, break deadlocks cleanly</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-muted)]">
                Run polls for dates, budgets, or venues. Drop a monthly Golden Veto on a dealbreaker, or spin the tie-breaker wheel when votes split evenly.
              </p>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span>Friday Dinner Poll</span>
                <span className="rubber-stamp border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">Decided</span>
              </div>
              <p className="font-display mt-2 text-base font-semibold text-[var(--ink)]">Woodfire Courtyard won the spin</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="h-full w-2/3 rounded-full bg-[var(--primary)]" />
              </div>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div className="card p-4 md:order-1 order-2">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
                <span>Roast &amp; Reed Cafe</span>
                <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[var(--primary)]">96% equal</span>
              </div>
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between rounded-lg bg-[var(--surface-2)] px-3 py-2">
                  <span className="font-medium text-[var(--ink)]">Ananya</span>
                  <span className="text-[var(--ink-muted)]">4.8 km · 14 min</span>
                </div>
                <div className="flex justify-between rounded-lg bg-[var(--surface-2)] px-3 py-2">
                  <span className="font-medium text-[var(--ink)]">Rohan</span>
                  <span className="text-[var(--ink-muted)]">5.1 km · 15 min</span>
                </div>
              </div>
            </div>
            <div className="md:order-2 order-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                <MapPin className="h-4 w-4" strokeWidth={1.75} /> Fair Midpoint Map
              </span>
              <h3 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)]">Real cafés &amp; parks at an equal distance</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-muted)]">
                Stop making one friend commute across town. Discover real nearby hangout spots balanced around everyone’s home with real road travel times.
              </p>
            </div>
          </div>

          {/* Feature 3 */}
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                <Ticket className="h-4 w-4" strokeWidth={1.75} /> Outing Boarding Pass
              </span>
              <h3 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)]">One ticket for RSVPs, packing &amp; arrival</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-muted)]">
                Every confirmed plan becomes a boarding pass with 1-tap arrival status, Bring-List Bingo, live GPS dots, and a photo scrapbook afterwards.
              </p>
            </div>
            <div className="ticket-card p-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-semibold text-[var(--ink)]">Saturday Trail Walk</span>
                <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">Boarded</span>
              </div>
              <div className="ticket-tear" />
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-md bg-[var(--surface-2)] px-2.5 py-1 text-[var(--ink)]">🚗 On my way</span>
                <span className="rounded-md bg-[var(--surface-2)] px-2.5 py-1 text-[var(--ink)]">🔊 Speaker claimed</span>
              </div>
            </div>
          </div>

          {/* Feature 4 */}
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div className="card p-4 md:order-1 order-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-semibold text-[var(--ink)]">Dinner &amp; Gelato</span>
                <span className="font-semibold text-[var(--primary)]">₹1,240</span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-3 text-xs">
                <span className="text-[var(--ink-muted)]">You owe Meera ₹340</span>
                <span className="rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 font-semibold text-[var(--primary)]">Pay via UPI</span>
              </div>
            </div>
            <div className="md:order-2 order-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                <Receipt className="h-4 w-4" strokeWidth={1.75} /> Split Expenses
              </span>
              <h3 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)]">Itemized bills, Treat Roulette &amp; UPI settle-up</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-muted)]">
                Split evenly to the rupee, tick off individual receipt items, spin Treat Roulette for coffee rounds, and settle with 1-tap UPI links.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works: 4 numbered steps */}
      <section id="how" className="border-t border-[var(--line)] bg-[var(--surface-2)] py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-ink)]">How it works</p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[var(--ink)]">From idea to meetup in four steps</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <li key={step.num} className="border-t border-[var(--line)] pt-4">
                <span className="font-display text-3xl font-semibold text-[var(--primary)]">{step.num}</span>
                <h3 className="font-display mt-2 text-lg font-semibold text-[var(--ink)]">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
