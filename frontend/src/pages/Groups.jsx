import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, KeyRound } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import GroupCard from '../components/GroupCard'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import { api, errorInfo } from '../services/api'
import { GROUP_VIBES } from '../utils/vibes'

export default function Groups() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null) // 'create' | 'join' | null
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [vibe, setVibe] = useState('chill')
  const [code, setCode] = useState('')

  const loadGroups = async () => {
    try {
      const { data } = await api.get('/groups')
      setGroups(data.groups)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api.get('/groups')
      .then(({ data }) => { if (active) setGroups(data.groups) })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const create = async (e) => {
    e.preventDefault()
    setSaving(true); setError('')
    try {
      await api.post('/groups', { name, description, vibe })
      setName(''); setDescription(''); setVibe('chill'); setModal(null)
      await loadGroups()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const join = async (e) => {
    e.preventDefault()
    setSaving(true); setError('')
    try {
      const { data } = await api.post('/invitations/redeem', { code })
      setModal(null); setCode('')
      navigate(`/app/groups/${data.groupId}`)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const shownGroups = groups.filter((group) => `${group.name} ${group.description || ''}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <>
      <PageHeader title="My groups" subtitle="Private groups you belong to."
        action={
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => setModal('join')}><KeyRound className="h-4 w-4" /> Join with code</button>
            <button className="btn-primary" onClick={() => setModal('create')}><Plus className="h-4 w-4" /> Create group</button>
          </div>
        } />
      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]">{error}</p>}
      {loading ? <p className="text-sm text-[var(--ink-muted)]">Loading groups...</p> : groups.length
        ? shownGroups.length
          ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shownGroups.map((g) => <GroupCard key={g.id} group={g} />)}</div>
          : <div className="card text-sm text-[var(--ink-muted)]">No groups match &quot;{search}&quot;.</div>
        : <div className="card text-sm text-[var(--ink-muted)]">No groups yet. Create one or join with an invite code.</div>}

      <Modal open={modal === 'create'} onClose={() => setModal(null)} title="Create a group">
        <form onSubmit={create} className="space-y-4">
          <FormField id="gname" label="Group name" value={name} onChange={(e) => setName(e.target.value)} required />
          <FormField id="gdesc" label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div>
            <span className="label">Squad vibe</span>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(GROUP_VIBES).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setVibe(item.key)}
                  className={`rounded-xl border p-2.5 text-left text-xs font-medium transition ${vibe === item.key ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--surface-2)]'}`}
                >
                  <span className="text-base">{item.emoji}</span> {item.label}
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary w-full" disabled={saving}>{saving ? 'Creating...' : 'Create group'}</button>
        </form>
      </Modal>
      <Modal open={modal === 'join'} onClose={() => setModal(null)} title="Join with invite code">
        <form onSubmit={join} className="space-y-4">
          <FormField id="code" label="Invite code" value={code} onChange={(e) => setCode(e.target.value)} required />
          <button className="btn-primary w-full" disabled={saving}>{saving ? 'Joining...' : 'Join group'}</button>
        </form>
      </Modal>
    </>
  )
}
