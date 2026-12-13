import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Link2, Plus, Wallet, Sparkles, RotateCcw, Share2, Download, Trash2 } from 'lucide-react'
import Avatar from '../components/Avatar'
import PollCard from '../components/PollCard'
import OutingCard from '../components/OutingCard'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import { api, errorInfo } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { GROUP_VIBES, getVibe } from '../utils/vibes'
import { shareToWhatsApp, downloadShareCard } from '../utils/shareCard'

const initialPoll = { title: '', type: 'OTHER', deadline: '', options: '' }
const initialOuting = { title: '', eventDate: '', placeId: '', meetingPoint: '', budget: '' }
const initialMystery = { title: '', eventDate: '', maxBudget: '' }
const SLOTS = ['morning', 'afternoon', 'evening', 'night']
const SLOT_EMOJI = { morning: '🌅', afternoon: '☀️', evening: '🌆', night: '🌙' }

function nextSevenDays() {
  const days = []
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(Date.now() + i * 24 * 60 * 60 * 1000)
    const iso = d.toISOString().slice(0, 10)
    const label = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    days.push({ iso, label })
  }
  return days
}

export default function GroupDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [group, setGroup] = useState(null)
  const [availSlots, setAvailSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState('')
  const [pollForm, setPollForm] = useState(initialPoll)
  const [outingForm, setOutingForm] = useState(initialOuting)
  const [mysteryForm, setMysteryForm] = useState(initialMystery)
  const [inviteCode, setInviteCode] = useState('')
  const [editVibe, setEditVibe] = useState('chill')
  const [saving, setSaving] = useState(false)

  const loadGroup = useCallback(async () => {
    try {
      const [gRes, aRes] = await Promise.all([api.get(`/groups/${id}`), api.get(`/groups/${id}/availability`)])
      setGroup(gRes.data.group)
      setAvailSlots(aRes.data.slots)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true
    Promise.all([api.get(`/groups/${id}`), api.get(`/groups/${id}/availability`)])
      .then(([gRes, aRes]) => {
        if (!active) return
        setGroup(gRes.data.group)
        setAvailSlots(aRes.data.slots)
      })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  const myMembership = useMemo(() => group?.members.find((member) => member.userId === user.id), [group, user.id])
  const canManage = ['OWNER', 'ADMIN'].includes(myMembership?.role)
  const isOwner = myMembership?.role === 'OWNER'

  const createInvite = async () => {
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/groups/${id}/invitations`)
      setInviteCode(data.code)
      setModal('invite')
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const createPoll = async (event) => {
    event.preventDefault()
    setSaving(true); setError('')
    try {
      await api.post(`/groups/${id}/polls`, {
        title: pollForm.title,
        type: pollForm.type,
        deadline: pollForm.deadline || undefined,
        options: pollForm.options.split('\n').map((option) => option.trim()).filter(Boolean),
      })
      setPollForm(initialPoll); setModal(''); await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const createOuting = async (event) => {
    event.preventDefault()
    setSaving(true); setError('')
    try {
      await api.post(`/groups/${id}/outings`, {
        ...outingForm,
        eventDate: new Date(outingForm.eventDate).toISOString(),
        placeId: outingForm.placeId || null,
        budget: outingForm.budget ? Number(outingForm.budget) : null,
      })
      setOutingForm(initialOuting); setModal(''); await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const createMystery = async (event) => {
    event.preventDefault()
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/groups/${id}/outings/mystery`, {
        title: mysteryForm.title,
        eventDate: new Date(mysteryForm.eventDate).toISOString(),
        maxBudget: mysteryForm.maxBudget ? Number(mysteryForm.maxBudget) : null,
      })
      setMysteryForm(initialMystery); setModal('')
      navigate(`/app/outings/${data.outing.id}`)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const toggleAvailability = async (day, slot) => {
    const mine = availSlots.find((s) => s.day === day && s.slot === slot && s.userId === user.id)
    const nextStatus = mine ? 'NONE' : 'FREE'
    try {
      const { data } = await api.put(`/groups/${id}/availability`, { day, slot, status: nextStatus })
      setAvailSlots(data.slots)
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const createPollFromHeatmap = async (topOptions) => {
    if (topOptions.length < 2) {
      setError('Mark at least 2 slots in the heatmap to turn them into a DATE poll!')
      return
    }
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/groups/${id}/availability/to-poll`, {
        title: 'When is everyone free? 📅',
        options: topOptions.slice(0, 6),
      })
      navigate(`/app/polls/${data.poll.id}`)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const undoChange = async (logId) => {
    setError('')
    try {
      await api.post(`/groups/${id}/audit/${logId}/undo`)
      await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const days = useMemo(() => nextSevenDays(), [])
  const heatmapStats = useMemo(() => {
    const counts = new Map()
    for (const s of availSlots) {
      const key = `${s.day}|${s.slot}`
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    const maxCount = counts.size ? Math.max(...counts.values()) : 0
    const bestOptions = days.flatMap((d) => SLOTS.map((slot) => ({
      key: `${d.iso}|${slot}`,
      label: `${d.label} (${slot})`,
      count: counts.get(`${d.iso}|${slot}`) ?? 0,
    }))).filter((x) => x.count > 0).sort((a, b) => b.count - a.count)
    return { counts, maxCount, bestOptions }
  }, [availSlots, days])

  const saveGroup = async (event) => {
    event.preventDefault()
    setSaving(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      await api.patch(`/groups/${id}`, { name: form.get('name'), description: form.get('description'), vibe: editVibe })
      setModal(''); await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const changeVibeQuick = async (vibeKey) => {
    setError('')
    try {
      await api.patch(`/groups/${id}`, { vibe: vibeKey })
      await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const changeRole = async (memberId, role) => {
    setError('')
    try {
      await api.patch(`/groups/${id}/members/${memberId}`, { role })
      await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const removeMember = async (memberId) => {
    setError('')
    try {
      await api.delete(`/groups/${id}/members/${memberId}`)
      await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const deleteGroup = async () => {
    if (!window.confirm(`Delete "${group.name}" and all its polls, outings, and expenses?`)) return
    setSaving(true); setError('')
    try {
      await api.delete(`/groups/${id}`)
      navigate('/app/groups')
    } catch (err) {
      setError(errorInfo(err).message)
      setSaving(false)
    }
  }

  const deletePlace = async (placeId) => {
    if (!window.confirm('Delete this place suggestion?')) return
    setError('')
    try {
      await api.delete(`/places/${placeId}`)
      await loadGroup()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  if (loading) return <p className="text-sm font-semibold text-[var(--ink-muted)]">Loading group...</p>
  if (!group) return <div role="alert" className="card">{error || 'Group not found.'} <Link to="/app/groups" className="text-[var(--primary)] underline">Back to groups</Link></div>

  const polls = group.polls.map((poll) => ({
    ...poll,
    type: poll.pollType.toLowerCase(),
    votes: poll.options.reduce((total, option) => total + option._count.votes, 0),
    deadline: poll.deadline ? new Date(poll.deadline).toLocaleDateString() : 'No deadline',
  }))
  const outings = group.outings.map((outing) => ({
    ...outing,
    date: new Date(outing.eventDate).toLocaleDateString(),
    place: outing.place?.name ?? outing.meetingPoint ?? 'Place to be decided',
    groupName: group.name,
    status: new Date(outing.eventDate) > new Date() ? 'upcoming' : 'past',
    going: outing.attendees.length,
    total: outing._count.attendees,
  }))

  const vibe = getVibe(group.vibe)
  const awards = group.squadAwards ?? []
  const meter = group.meetupMeter
  const topRated = group.topRatedPlaces ?? []
  const auditLogs = group.auditLogs ?? []

  return (
    <>
      <div className={`mb-6 rounded-2xl ${vibe.banner} p-6 text-white`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              {vibe.emoji} {vibe.label} Vibe · {vibe.tagline}
            </span>
            <h1 className="font-display mt-2 text-3xl font-semibold">{group.name}</h1>
            <p className="mt-1 text-sm font-medium text-white/90">{group.description || 'Your group planning space.'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-squishy border-white/30 bg-white text-[#0F766E]" onClick={createInvite} disabled={saving}><Link2 className="h-4 w-4" /> Invite</button>
            {canManage && <button className="btn-squishy border-white/30 bg-white/15 text-white hover:bg-white/25" onClick={() => { setEditVibe(group.vibe || 'chill'); setModal('edit') }}>Edit</button>}
            {isOwner && <button type="button" className="btn-squishy border-white/30 bg-[#B91C1C] text-white hover:opacity-90" onClick={deleteGroup} disabled={saving}><Trash2 className="h-4 w-4" /> Delete</button>}
            <Link className="btn-squishy border-white/30 bg-white/15 text-white hover:bg-white/25" to={`/app/groups/${id}/expenses`}><Wallet className="h-4 w-4" /> Expenses</Link>
          </div>
        </div>
        {canManage && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-white/80">Vibe:</span>
            {Object.values(GROUP_VIBES).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => changeVibeQuick(item.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${group.vibe === item.key ? 'bg-white text-[#1C1917]' : 'bg-white/15 text-white hover:bg-white/25'}`}
              >
                {item.emoji} {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {awards.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">Squad Awards</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {awards.map((award, idx) => (
              <div key={award.key} className="sticker-card animate-pop group flex items-center gap-3 py-3.5 transition hover:-translate-y-0.5" style={{ animationDelay: `${idx * 60}ms` }}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-2xl">{award.emoji}</span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--primary)]">{award.title}</p>
                  <p className="truncate text-sm font-semibold text-[var(--ink)]">{award.name}</p>
                  <p className="text-xs font-medium text-[var(--ink-muted)]">{award.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]">{error}</p>}

      {meter && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{meter.streakMonths > 0 ? '🔥' : '⏰'}</span>
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">
                {meter.streakMonths > 0
                  ? `Meetup Meter: ${meter.streakMonths}-month streak!`
                  : meter.daysSinceLast != null
                    ? `It's been ${meter.daysSinceLast} days since your last hangout—time to plan!`
                    : 'Meetup Meter: Plan your first squad hangout!'}
              </p>
              <p className="text-xs font-medium text-[var(--ink-muted)]">Groups that meet monthly keep the streak alive.</p>
            </div>
          </div>
          <button type="button" className="btn-secondary text-xs" onClick={() => setModal('mystery')}>
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-ink)]" /> Mystery Meetup
          </button>
        </div>
      )}

      {/* Availability Heatmap */}
      <section className="sticker-card mb-6 overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Availability Heatmap</h2>
            <p className="text-xs font-medium text-[var(--ink-muted)]">Tap slots you&apos;re free—darker teal means more friends can make it.</p>
          </div>
          <button
            type="button"
            disabled={saving || heatmapStats.bestOptions.length < 2}
            onClick={() => createPollFromHeatmap(heatmapStats.bestOptions.map((b) => b.label))}
            className="btn-primary text-xs"
          >
            Turn best slots into DATE poll
          </button>
        </div>
        <table className="w-full min-w-[520px] border-separate border-spacing-1.5 text-center text-xs">
          <thead>
            <tr>
              <th className="p-1 text-left font-semibold text-[var(--ink-muted)]">Slot</th>
              {days.map((d) => <th key={d.iso} className="p-1 font-semibold text-[var(--ink)]">{d.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {SLOTS.map((slot) => (
              <tr key={slot}>
                <td className="p-1 text-left font-semibold capitalize text-[var(--ink-muted)]">{SLOT_EMOJI[slot]} {slot}</td>
                {days.map((d) => {
                  const count = heatmapStats.counts.get(`${d.iso}|${slot}`) ?? 0
                  const mine = availSlots.some((s) => s.day === d.iso && s.slot === slot && s.userId === user.id)
                  const isBest = heatmapStats.maxCount > 0 && count === heatmapStats.maxCount
                  const shade = count === 0 ? 'bg-[var(--surface-2)] text-[var(--ink-muted)]' : count === 1 ? 'bg-[var(--primary-soft)] text-[var(--primary-hover)]' : count === 2 ? 'bg-[var(--primary)]/70 text-white' : 'bg-[var(--primary)] text-white'
                  return (
                    <td key={d.iso}>
                      <button
                        type="button"
                        onClick={() => toggleAvailability(d.iso, slot)}
                        className={`w-full rounded-xl border py-2 font-semibold transition ${shade} ${mine ? 'border-[var(--ink)]' : 'border-transparent'} ${isBest ? 'ring-2 ring-[var(--accent)]' : ''}`}
                        title={`${count} free${mine ? ' (including you)' : ''}`}
                      >
                        {count > 0 ? `${count}✓` : '·'}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-1">
          <h2 className="font-display mb-3 text-lg font-semibold text-[var(--ink)]">Members ({group.members.length})</h2>
          <ul className="space-y-3">
            {group.members.map((member) => (
              <li key={member.userId} className="flex items-center gap-3">
                <Avatar name={member.user.name} size="sm" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-[var(--ink)]">{member.user.name}</p><p className="text-xs text-[var(--ink-muted)]">{member.user.city || 'Location not shared'}</p></div>
                {isOwner && member.role !== 'OWNER' ? (
                  <select aria-label={`Role for ${member.user.name}`} className="input w-auto px-2 py-1 text-xs" value={member.role} onChange={(event) => changeRole(member.userId, event.target.value)}>
                    <option value="MEMBER">Member</option><option value="ADMIN">Admin</option>
                  </select>
                ) : <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-xs capitalize text-[var(--primary-hover)]">{member.role.toLowerCase()}</span>}
                {canManage && member.role !== 'OWNER' && <button className="text-xs font-semibold text-[var(--danger)] hover:underline" onClick={() => removeMember(member.userId)}>Remove</button>}
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-6 lg:col-span-2">
          <section>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-lg font-semibold text-[var(--ink)]">Polls</h2><button className="btn-primary" onClick={() => setModal('poll')}><Plus className="h-4 w-4" /> New poll</button></div>
            {polls.length ? <div className="grid gap-4 sm:grid-cols-2">{polls.map((poll) => <PollCard key={poll.id} poll={poll} />)}</div> : <div className="card text-sm text-[var(--ink-muted)]">No polls yet. Create one to decide together.</div>}
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-lg font-semibold text-[var(--ink)]">Place suggestions</h2><Link to="/app/discover" className="text-sm font-semibold text-[var(--primary)] hover:underline">Discover places</Link></div>
            <div className="space-y-3">{group.places.map((place) => (
              <div key={place.id} className="card flex items-center gap-3 py-4">
                <span className="text-xl">📍</span><div className="flex-1"><p className="font-medium text-[var(--ink)]">{place.name}</p><p className="text-xs text-[var(--ink-muted)]">{place.address || 'Address not provided'} · {place.user.name}</p></div>
                {place.estimatedCost != null && <span className="text-sm font-semibold text-[var(--ink)]">₹{place.estimatedCost}</span>}
                {(canManage || place.suggestedBy === user.id) && (
                  <button type="button" onClick={() => deletePlace(place.id)} aria-label={`Delete ${place.name}`} className="text-[var(--ink-muted)] hover:text-[var(--danger)]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>))}
              {!group.places.length && <div className="card text-sm text-[var(--ink-muted)]">No places suggested yet.</div>}
            </div>
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Outings</h2>
              <div className="flex gap-2">
                <button className="btn-secondary text-xs" onClick={() => setModal('mystery')}>Mystery Meetup</button>
                <button className="btn-primary" onClick={() => setModal('outing')}><Plus className="h-4 w-4" /> Plan outing</button>
              </div>
            </div>
            {outings.length ? <div className="grid gap-4 sm:grid-cols-2">{outings.map((outing) => <OutingCard key={outing.id} outing={outing} />)}</div> : <div className="card text-sm text-[var(--ink-muted)]">No outings planned yet.</div>}
          </section>

          {topRated.length > 0 && (
            <section className="sticker-card">
              <h2 className="font-display mb-3 text-lg font-semibold text-[var(--ink)]">Top-Rated Squad Spots</h2>
              <ul className="space-y-2">
                {topRated.map((spot) => (
                  <li key={spot.id} className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm">
                    <span className="font-semibold text-[var(--ink)]">{spot.name} <span className="text-xs text-[var(--ink-muted)]">({spot.category})</span></span>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">⭐ {spot.avgRating} ({spot.ratingCount})</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {auditLogs.length > 0 && (
            <section className="card">
              <h2 className="font-display mb-3 text-lg font-semibold text-[var(--ink)]">Activity &amp; Undo Log</h2>
              <ul className="space-y-2">
                {auditLogs.slice(0, 6).map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--ink)]">{log.actor.name}</span>{' '}
                      <span className="font-medium text-[var(--ink-muted)]">{log.summary}</span>
                      <span className="ml-2 text-[var(--ink-muted)]">{new Date(log.createdAt).toLocaleDateString()}</span>
                    </div>
                    {!log.undoneAt ? (
                      <button type="button" onClick={() => undoChange(log.id)} className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]">
                        <RotateCcw className="h-3 w-3" /> Undo
                      </button>
                    ) : (
                      <span className="font-semibold text-[var(--ink-muted)]">Undone</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <Modal open={modal === 'invite'} onClose={() => setModal('')} title="Invite code">
        <p className="text-sm text-[var(--ink-muted)]">Share this code with people you want to invite. It expires in seven days.</p>
        <code className="mt-4 block break-all rounded-xl bg-[var(--surface-2)] p-4 text-sm font-semibold text-[var(--primary-hover)]">{inviteCode}</code>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => shareToWhatsApp(`👯 Join our MeetMate squad "${group.name}"!\nInvite code: ${inviteCode}\nOpen MeetMate: ${window.location.origin}/app/groups`)}
          >
            <Share2 className="h-4 w-4" /> Share on WhatsApp
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => downloadShareCard({ title: `Join ${group.name}`, subtitle: `Invite code: ${inviteCode}`, badge: '👯 SQUAD INVITE' })}
            aria-label="Download invite card"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </Modal>
      <Modal open={modal === 'mystery'} onClose={() => setModal('')} title="Plan a Mystery Meetup">
        <form onSubmit={createMystery} className="space-y-4">
          <p className="text-xs font-medium text-[var(--ink-muted)]">MeetMate will secretly pick a spot from your group&apos;s suggestions within budget and reveal it only on meetup day!</p>
          <FormField id="mys-title" label="Mystery outing name" placeholder="e.g. Secret Friday Hangout" value={mysteryForm.title} onChange={(e) => setMysteryForm({ ...mysteryForm, title: e.target.value })} required />
          <FormField id="mys-date" label="Date and time" type="datetime-local" value={mysteryForm.eventDate} onChange={(e) => setMysteryForm({ ...mysteryForm, eventDate: e.target.value })} required />
          <FormField id="mys-budget" label="Max budget per person (₹, optional)" type="number" min="0" value={mysteryForm.maxBudget} onChange={(e) => setMysteryForm({ ...mysteryForm, maxBudget: e.target.value })} />
          <button className="btn-primary w-full" disabled={saving}>{saving ? 'Creating...' : 'Create Mystery Meetup'}</button>
        </form>
      </Modal>
      <Modal open={modal === 'edit'} onClose={() => setModal('')} title="Edit group">
        <form onSubmit={saveGroup} className="space-y-4">
          <FormField id="edit-group-name" name="name" label="Group name" defaultValue={group.name} required />
          <FormField id="edit-group-description" name="description" label="Description" defaultValue={group.description || ''} />
          <div>
            <span className="label">Squad vibe</span>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(GROUP_VIBES).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setEditVibe(item.key)}
                  className={`rounded-xl border p-2.5 text-left text-xs font-semibold transition ${editVibe === item.key ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]'}`}
                >
                  {item.emoji} {item.label}
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary w-full" disabled={saving}>Save group</button>
        </form>
      </Modal>
      <Modal open={modal === 'poll'} onClose={() => setModal('')} title="Create a poll">
        <form onSubmit={createPoll} className="space-y-4">
          <FormField id="poll-title" label="Question" value={pollForm.title} onChange={(event) => setPollForm({ ...pollForm, title: event.target.value })} required />
          <label className="block"><span className="label">Poll type</span><select className="input" value={pollForm.type} onChange={(event) => setPollForm({ ...pollForm, type: event.target.value })}>
            {['OTHER', 'DATE', 'TIME', 'PLACE', 'BUDGET'].map((type) => <option key={type} value={type}>{type[0] + type.slice(1).toLowerCase()}</option>)}
          </select></label>
          <label className="block"><span className="label">Options (one per line)</span><textarea className="input min-h-28" value={pollForm.options} onChange={(event) => setPollForm({ ...pollForm, options: event.target.value })} required /></label>
          <FormField id="poll-deadline" label="Deadline (optional)" type="datetime-local" value={pollForm.deadline} onChange={(event) => setPollForm({ ...pollForm, deadline: event.target.value })} />
          <button className="btn-primary w-full" disabled={saving}>Create poll</button>
        </form>
      </Modal>
      <Modal open={modal === 'outing'} onClose={() => setModal('')} title="Plan an outing">
        <form onSubmit={createOuting} className="space-y-4">
          <FormField id="outing-title" label="Outing name" value={outingForm.title} onChange={(event) => setOutingForm({ ...outingForm, title: event.target.value })} required />
          <FormField id="outing-date" label="Date and time" type="datetime-local" value={outingForm.eventDate} onChange={(event) => setOutingForm({ ...outingForm, eventDate: event.target.value })} required />
          <label className="block"><span className="label">Suggested place</span><select className="input" value={outingForm.placeId} onChange={(event) => setOutingForm({ ...outingForm, placeId: event.target.value })}>
            <option value="">Choose later</option>{group.places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
          </select></label>
          <FormField id="outing-meeting-point" label="Meeting point" value={outingForm.meetingPoint} onChange={(event) => setOutingForm({ ...outingForm, meetingPoint: event.target.value })} />
          <FormField id="outing-budget" label="Budget per person (₹)" type="number" min="0" value={outingForm.budget} onChange={(event) => setOutingForm({ ...outingForm, budget: event.target.value })} />
          <button className="btn-primary w-full" disabled={saving}>Create outing</button>
        </form>
      </Modal>
    </>
  )
}
