const COLORS = ['#14b8a6', '#34d399', '#fde047', '#8b5cf6', '#2dd4bf', '#a78bfa']

/** Spawns a brief zero-dependency celebration confetti burst across the viewport. */
export function launchConfetti(count = 42) {
  if (typeof document === 'undefined') return
  const root = document.createElement('div')
  root.setAttribute('aria-hidden', 'true')
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;'
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span')
    const size = 7 + Math.random() * 8
    const left = Math.random() * 100
    const delay = Math.random() * 0.35
    const duration = 1.5 + Math.random() * 1.1
    const color = COLORS[i % COLORS.length]
    const shape = i % 3 === 0 ? '9999px' : '3px'
    piece.style.cssText = `
      position:absolute;top:-20px;left:${left}%;width:${size}px;height:${size * 0.75}px;
      background:${color};border-radius:${shape};
      animation:confetti-fall ${duration}s cubic-bezier(.25,.6,.35,1) ${delay}s forwards;
    `
    root.appendChild(piece)
  }
  document.body.appendChild(root)
  window.setTimeout(() => root.remove(), 3000)
}
