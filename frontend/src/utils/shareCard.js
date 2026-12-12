/** Opens WhatsApp with a formatted MeetMate share message. */
export function shareToWhatsApp(text) {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** Generates and downloads a crisp PNG share card for WhatsApp/Instagram stories. */
export function downloadShareCard({ title, subtitle, badge = 'MEETMATE SQUAD', footer = 'Less chatting. More meeting.' }) {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 520
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const grad = ctx.createLinearGradient(0, 0, 900, 520)
  grad.addColorStop(0, '#14b8a6')
  grad.addColorStop(0.55, '#0d9488')
  grad.addColorStop(1, '#8b5cf6')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 900, 520)

  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.roundRect(48, 48, 804, 424, 36)
  ctx.fill()

  ctx.fillStyle = '#fde047'
  ctx.beginPath()
  ctx.roundRect(84, 84, 240, 42, 21)
  ctx.fill()

  ctx.fillStyle = '#0f2f2b'
  ctx.font = '800 18px system-ui, sans-serif'
  ctx.fillText(badge, 108, 111)

  ctx.fillStyle = '#0f2f2b'
  ctx.font = '900 44px system-ui, sans-serif'
  ctx.fillText(title.slice(0, 34), 84, 200)

  ctx.fillStyle = '#475569'
  ctx.font = '700 24px system-ui, sans-serif'
  ctx.fillText(subtitle.slice(0, 56), 84, 260)

  ctx.strokeStyle = '#99f6e4'
  ctx.setLineDash([10, 10])
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(84, 340)
  ctx.lineTo(816, 340)
  ctx.stroke()

  ctx.fillStyle = '#0d9488'
  ctx.font = '800 22px system-ui, sans-serif'
  ctx.fillText(`📍 ${footer}`, 84, 410)

  const link = document.createElement('a')
  link.download = 'meetmate-card.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}

