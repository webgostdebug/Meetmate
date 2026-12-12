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
      <h2 className="mb-3 mt-6 text-xl font-black text-brand-900">{title}</h2>
      {list.length
        ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((outing) => <OutingCard key={outing.id} outing={outing} />)}</div>
        : <div className="card text-sm text-slate-500">Nothing here yet.</div>}
    </>
  )

  return (
    <>
      <PageHeader emoji="🎉" title="Outings" subtitle="Your upcoming and past meetups."
        action={<Link className="btn-secondary" to="/app/calendar">Open calendar</Link>} />
      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}
      {loading ? <p className="text-sm font-bold text-slate-500">Loading outings...</p> : <>
        {section('Upcoming', outings.filter((outing) => outing.status === 'upcoming'))}
        {section('Past', outings.filter((outing) => outing.status === 'past'))}
      </>}
    </>
  )
}
