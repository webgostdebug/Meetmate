import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Download } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { api, errorInfo } from '../services/api'

const asDateInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

const icsText = (outing) => String(outing).replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r?\n/g, '\\n')
const icsDate = (date) => new Date(date).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const initialRange = (() => {
  const today = new Date()
  return {
    from: asDateInput(today),
    to: asDateInput(new Date(today.getTime() + 180 * 24 * 60 * 60 * 1000)),
  }
})()

export default function Calendar() {
  const [from, setFrom] = useState(initialRange.from)
  const [to, setTo] = useState(initialRange.to)
  const [outings, setOutings] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api.get('/calendar', { params: { from: new Date(`${from}T00:00:00`).toISOString(), to: new Date(`${to}T23:59:59`).toISOString() } })
      .then(({ data }) => { if (active) setOutings(data.outings) })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [from, to])

  const downloadCalendar = () => {
    const events = outings.map((outing) => [
      'BEGIN:VEVENT',
      `UID:${outing.id}@meetmate`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(outing.eventDate)}`,
      `DTEND:${icsDate(new Date(new Date(outing.eventDate).getTime() + 60 * 60 * 1000))}`,
      `SUMMARY:${icsText(outing.title)}`,
      `DESCRIPTION:${icsText(`MeetMate group: ${outing.group.name}${outing.meetingPoint ? ` | Meeting point: ${outing.meetingPoint}` : ''}`)}`,
      `LOCATION:${icsText(outing.place?.name ?? outing.meetingPoint ?? '')}`,
      'END:VEVENT',
    ].join('\r\n'))
    const file = new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//MeetMate//Calendar//EN\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = 'meetmate-outings.ics'; anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeader title="Calendar" subtitle="Your group outings in one place."
        action={<button className="btn-secondary" onClick={downloadCalendar} disabled={!outings.length}><Download className="h-4 w-4" /> Export .ics</button>} />
      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]">{error}</p>}
      <form onSubmit={(event) => { event.preventDefault(); setError(''); setLoading(true); loadCalendar() }} className="card mb-5 flex flex-wrap items-end gap-3">
        <label className="flex-1"><span className="label">From</span><input className="input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} required /></label>
        <label className="flex-1"><span className="label">To</span><input className="input" type="date" value={to} onChange={(event) => setTo(event.target.value)} required /></label>
        <button className="btn-primary" disabled={loading}><CalendarDays className="h-4 w-4" /> Show outings</button>
      </form>
      <p className="mb-4 text-xs text-[var(--ink-muted)]">MeetMate creates in-app reminders 24 hours before outings. Reminders are delivered while the backend is running.</p>
      {loading ? <p className="text-sm font-semibold text-[var(--ink-muted)]">Loading calendar...</p> : outings.length ? (
        <ul className="space-y-3">{outings.map((outing) => (
          <li key={outing.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-semibold text-[var(--ink)]">{outing.title}</p><p className="text-sm text-[var(--ink-muted)]">{outing.group.name} · {new Date(outing.eventDate).toLocaleString()}</p><p className="text-xs text-[var(--ink-muted)]">{outing.place?.name || outing.meetingPoint || 'Place to be decided'}</p></div>
            <Link to={`/app/outings/${outing.id}`} className="text-sm font-semibold text-[var(--primary)] hover:underline">View outing</Link>
          </li>
        ))}</ul>
      ) : <div className="card text-sm text-[var(--ink-muted)]">No outings in this date range.</div>}
    </>
  )
}
