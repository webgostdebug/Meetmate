import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellOff, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { api, errorInfo } from '../services/api'

export default function Notifications() {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [pushState, setPushState] = useState(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'))

  const enablePush = async () => {
    if (typeof Notification === 'undefined') return
    const perm = await Notification.requestPermission()
    setPushState(perm)
    if (perm === 'granted') {
      new Notification('MeetMate alerts enabled! 🎉', { body: 'You will get nudges for polls and outing reminders.' })
    }
  }

  useEffect(() => {
    let active = true
    api.get('/notifications')
      .then(({ data }) => { if (active) setItems(data.notifications) })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const markRead = async (id) => {
    setError('')
    try {
      await api.patch(`/notifications/${id}/read`)
      setItems((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item))
      window.dispatchEvent(new Event('meetmate:notifications-updated'))
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const markAllRead = async () => {
    setError('')
    try {
      await api.patch('/notifications/read-all')
      setItems((current) => current.map((item) => ({ ...item, isRead: true })))
      window.dispatchEvent(new Event('meetmate:notifications-updated'))
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const removeNotification = async (id) => {
    setError('')
    try {
      await api.delete(`/notifications/${id}`)
      setItems((current) => current.filter((item) => item.id !== id))
      window.dispatchEvent(new Event('meetmate:notifications-updated'))
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  return (
    <>
      <PageHeader title="Notifications" subtitle="Updates from your groups and outings."
        action={
          <div className="flex flex-wrap gap-2">
            {pushState !== 'unsupported' && pushState !== 'granted' && (
              <button type="button" className="btn-secondary" onClick={enablePush}>Enable push alerts</button>
            )}
            <button className="btn-secondary" onClick={markAllRead} disabled={!items.some((item) => !item.isRead)}>Mark all read</button>
          </div>
        } />
      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]">{error}</p>}
      {loading ? <p className="text-sm text-[var(--ink-muted)]">Loading notifications...</p> : items.length === 0
        ? <EmptyState icon={BellOff} title="All caught up" text="No notifications yet." />
        : <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className={`card flex items-start gap-3 py-4 ${item.isRead ? '' : 'border-[var(--primary)] bg-[var(--primary-soft)]'}`}>
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.isRead ? 'bg-[var(--line)]' : 'bg-[var(--accent)]'}`} />
              <div className="flex-1">
                <p className="font-medium text-[var(--ink)]">{item.title}</p><p className="text-sm text-[var(--ink-muted)]">{item.message}</p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">{new Date(item.createdAt).toLocaleString()}</p>
                {item.link && <Link to={item.link} className="mt-2 inline-block text-xs font-semibold text-[var(--primary)] hover:underline">Open update</Link>}
              </div>
              {!item.isRead && <button onClick={() => markRead(item.id)} className="text-xs font-semibold text-[var(--primary)] hover:underline">Mark read</button>}
              <button type="button" onClick={() => removeNotification(item.id)} aria-label="Delete notification" className="text-[var(--ink-muted)] hover:text-[var(--danger)]">
                <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>}
    </>
  )
}
