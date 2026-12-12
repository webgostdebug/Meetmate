import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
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
      <PageHeader emoji="🔔" title="Notifications" subtitle="Updates from your groups and outings."
        action={
          <div className="flex flex-wrap gap-2">
            {pushState !== 'unsupported' && pushState !== 'granted' && (
              <button type="button" className="btn-secondary" onClick={enablePush}>📲 Enable push alerts</button>
            )}
            <button className="btn-secondary" onClick={markAllRead} disabled={!items.some((item) => !item.isRead)}>Mark all read</button>
          </div>
        } />
      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}
      {loading ? <p className="text-sm font-bold text-slate-500">Loading notifications...</p> : items.length === 0
        ? <EmptyState emoji="🔕" title="All caught up" text="No notifications yet." />
        : <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className={`card flex items-start gap-3 py-4 ${item.isRead ? '' : 'border-brand-200 bg-brand-50/40'}`}>
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.isRead ? 'bg-slate-300' : 'bg-brand-600'}`} />
              <div className="flex-1">
                <p className="font-medium text-slate-900">{item.title}</p><p className="text-sm text-slate-600">{item.message}</p>
                <p className="mt-1 text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</p>
                {item.link && <Link to={item.link} className="mt-2 inline-block text-xs font-bold text-brand-700 hover:underline">Open update</Link>}
              </div>
              {!item.isRead && <button onClick={() => markRead(item.id)} className="text-xs font-semibold text-brand-700 hover:underline">Mark read</button>}
              <button type="button" onClick={() => removeNotification(item.id)} aria-label="Delete notification" className="text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>}
    </>
  )
}
