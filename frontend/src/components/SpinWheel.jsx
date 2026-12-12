import { useMemo, useState } from 'react'
import { launchConfetti } from '../utils/confetti'

const SLICE_COLORS = ['#14b8a6', '#8b5cf6', '#34d399', '#f59e0b', '#0d9488', '#7c3aed', '#10b981', '#a78bfa']

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function slicePath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`
}

export default function SpinWheel({ items, onPick, spinLabel = 'Spin the wheel! 🎡', confirmLabel, onConfirm, busy = false }) {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState(null)

  const slices = useMemo(() => {
    const list = items.length >= 2 ? items : [...items, ...items]
    const angle = 360 / Math.max(list.length, 1)
    return list.map((item, idx) => ({
      ...item,
      startAngle: idx * angle,
      endAngle: (idx + 1) * angle,
      midAngle: idx * angle + angle / 2,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
    }))
  }, [items])

  if (!items.length) return null

  const spin = () => {
    if (spinning || busy) return
    const idx = Math.floor(Math.random() * slices.length)
    const chosen = slices[idx]
    const fullTurns = 360 * (4 + Math.floor(Math.random() * 2))
    const jitter = (Math.random() - 0.5) * (360 / slices.length) * 0.55
    const targetMod = (360 - (chosen.midAngle + jitter) + 360) % 360
    const currentMod = rotation % 360
    const delta = fullTurns + ((targetMod - currentMod + 360) % 360)

    setSpinning(true)
    setWinner(null)
    setRotation((prev) => prev + delta)

    window.setTimeout(() => {
      setSpinning(false)
      setWinner(chosen)
      launchConfetti(36)
      onPick?.(chosen)
    }, 3100)
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center">
        <div
          className={`absolute -top-3 z-10 h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-amber-400 drop-shadow transition-transform ${spinning ? 'scale-125 animate-bounce' : ''}`}
          aria-hidden="true"
        />
        <svg
          viewBox="0 0 240 240"
          className="h-60 w-60 rounded-full border-4 border-white shadow-xl"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? 'transform 3s cubic-bezier(0.14, 0.88, 0.22, 1)' : 'none',
          }}
        >
          {slices.map((s, i) => {
            const labelPos = polarToCartesian(120, 120, 74, s.midAngle)
            const short = s.label.length > 13 ? `${s.label.slice(0, 12)}…` : s.label
            return (
              <g key={`${s.id}-${i}`}>
                <path d={slicePath(120, 120, 118, s.startAngle, s.endAngle)} fill={s.color} stroke="#ffffff" strokeWidth="2.5" />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="800"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${s.midAngle - 90}, ${labelPos.x}, ${labelPos.y})`}
                >
                  {short}
                </text>
              </g>
            )
          })}
          <circle cx="120" cy="120" r="18" fill="#ffffff" stroke="#14b8a6" strokeWidth="4" />
          <text x="120" y="121" textAnchor="middle" dominantBaseline="middle" fontSize="13">✨</text>
        </svg>
      </div>

      {winner && (
        <div className="animate-pop w-full rounded-2xl border-2 border-amber-200 bg-sunny/60 px-4 py-3 text-center">
          <p className="text-xs font-black uppercase tracking-wider text-amber-800">🎉 Fate has spoken</p>
          <p className="mt-0.5 text-lg font-black text-slate-900">{winner.label}</p>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primary" onClick={spin} disabled={spinning || busy}>
          {spinning ? 'Spinning...' : spinLabel}
        </button>
        {winner && onConfirm && (
          <button type="button" className="btn-secondary border-emerald-300 bg-mint/40 text-emerald-900" onClick={() => onConfirm(winner)} disabled={busy}>
            {confirmLabel || 'Lock Winner'}
          </button>
        )}
      </div>
    </div>
  )
}

