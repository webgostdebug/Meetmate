import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import OutingCard from '../components/OutingCard'
import { api, errorInfo } from '../services/api'

export default function Outings() {
  const [outings, setOutings] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/outings')
      .then(({ data }) => setOutings(data.outings.map((outing) => ({ ...outing, place: outing.placeName }))))
      .catch((err) => setError(errorInfo(err).message))
      .finally(() => setLoading(false))
  }, [])

  const section = (title, list) => (
    <>
      <h2 className="font-display mb-3 mt-6 text-xl font-semibold text-[var(--ink)]">{title}</h2>
      {list.length
        ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((outing) => <OutingCard key={outing.id} outing={outing} />)}</div>
        : <div className="card text-sm text-[var(--ink-muted)]">Nothing here yet.</div>}
    </>
  )

  return (
    <>
      <PageHeader title="Outings" subtitle="Your upcoming and past meetups."
        action={<Link className="btn-secondary" to="/app/calendar">Open calendar</Link>} />
      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]">{error}</p>}
      {loading ? <p className="text-sm text-[var(--ink-muted)]">Loading outings...</p> : <>
        {section('Upcoming', outings.filter((outing) => outing.status === 'upcoming'))}
        {section('Past', outings.filter((outing) => outing.status === 'past'))}
      </>}
    </>
  )
}
