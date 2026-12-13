import { useEffect, useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Check, ShieldAlert, Sparkles, BellRing, Share2, Download, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import SpinWheel from '../components/SpinWheel'
import { api, errorInfo } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { launchConfetti } from '../utils/confetti'
import { shareToWhatsApp, downloadShareCard } from '../utils/shareCard'

const STICKERS = ['🔥', '🫡', '🍕', '💀', '🎉', '❤️']

export default function PollDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [poll, setPoll] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [wheelOpen, setWheelOpen] = useState(false)
  const [wheelMode, setWheelMode] = useState('ties') // 'ties' | 'all'
  const [nudgeMsg, setNudgeMsg] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/polls/${id}`)
      .then(({ data }) => { if (active) setPoll(data.poll) })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  const vote = async (optionId) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.put(`/polls/${id}/vote`, { optionId })
      setPoll(data.poll)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const nudgeNonVoters = async () => {
    setSaving(true); setError(''); setNudgeMsg('')
    try {
      const { data } = await api.post(`/polls/${id}/nudge`)
      setNudgeMsg(data.nudgedCount ? `Nudged ${data.nudgedCount} friend(s) 👀` : 'Everyone has already voted! 🎉')
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const closePoll = async () => {
    setSaving(true); setError('')
    try {
      const { data } = await api.patch(`/polls/${id}/close`)
      setPoll(data.poll)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const deletePoll = async () => {
    if (!window.confirm('Delete this poll?')) return
    setSaving(true); setError('')
    try {
      await api.delete(`/polls/${id}`)
      navigate(`/app/groups/${poll.groupId}`)
    } catch (err) {
      setError(errorInfo(err).message)
      setSaving(false)
    }
  }

  const react = async (optionId, emoji) => {
    setError('')
    try {
      const { data } = await api.put(`/polls/${id}/options/${optionId}/react`, { emoji })
      setPoll(data.poll)
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const dropVeto = async (optionId) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/polls/${id}/veto`, { optionId })
      setPoll(data.poll)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const lockWheelWinner = async (picked) => {
    setSaving(true); setError('')
    try {
      const { data } = await api.post(`/polls/${id}/spin`, { optionId: picked.id })
      setPoll(data.poll)
      setWheelOpen(false)
      launchConfetti(48)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const wheelItems = useMemo(() => {
    if (!poll?.options?.length) return []
    const nonVetoed = poll.options.filter((o) => !(o.vetoedBy?.length))
    const pool = nonVetoed.length >= 2 ? nonVetoed : poll.options
    if (wheelMode === 'ties') {
      const maxVotes = Math.max(...pool.map((o) => o.votes))
      const tied = pool.filter((o) => o.votes === maxVotes)
      if (tied.length >= 2) return tied.map((o) => ({ id: o.id, label: o.optionText }))
    }
    return pool.map((o) => ({ id: o.id, label: o.optionText }))
  }, [poll, wheelMode])

  if (loading) return <p className="text-sm font-bold text-slate-500">Loading poll...</p>
  if (!poll) return <div role="alert" className="card">{error || 'Poll not found.'} <Link to="/app" className="text-brand-700 underline">Back</Link></div>

  const closed = poll.status === 'CLOSED'
  const deadlineLabel = poll.deadline ? new Date(poll.deadline).toLocaleString() : 'No deadline'
  const canLock = poll.createdBy === user.id
  const nonVetoed = poll.options.filter((o) => !(o.vetoedBy?.length))
  const topVotes = nonVetoed.length ? Math.max(...nonVetoed.map((o) => o.votes)) : 0
  const hasTie = nonVetoed.filter((o) => o.votes === topVotes).length > 1 && poll.totalVotes > 0

  return (
    <>
      <PageHeader
        title={poll.title}
        subtitle={`Closes ${deadlineLabel} · ${poll.totalVotes} votes`}
        action={
          <div className="flex flex-wrap gap-2">
            {poll.status === 'ACTIVE' && (
              <button type="button" className="btn-secondary" disabled={saving} onClick={nudgeNonVoters}>
                <BellRing className="h-4 w-4" /> Nudge 👀
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => shareToWhatsApp(`🗳️ MeetMate Poll: "${poll.title}"\n${poll.options.map((o) => `• ${o.optionText} (${o.votes} votes)`).join('\n')}\nVote here: ${window.location.href}`)}
            >
              <Share2 className="h-4 w-4" /> WhatsApp
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => downloadShareCard({
                title: poll.title,
                subtitle: `${poll.totalVotes} votes · Top: ${[...poll.options].sort((a, b) => b.votes - a.votes)[0]?.optionText || 'TBD'}`,
                badge: '🗳️ SQUAD POLL',
              })}
              aria-label="Download poll share card"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setWheelMode(hasTie ? 'ties' : 'all'); setWheelOpen(true) }}
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-ink)]" /> {hasTie ? 'Break tie with wheel' : 'Spin Wheel'}
            </button>
            {canLock && poll.status === 'ACTIVE' && (
              <button className="btn-secondary" disabled={saving} onClick={closePoll}>Close poll</button>
            )}
            {canLock && (
              <button type="button" className="btn-secondary border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger-soft)]" disabled={saving} onClick={deletePoll} aria-label="Delete poll">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        }
      />

      {nudgeMsg && <p className="mb-4 rounded-xl bg-[var(--primary-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-hover)]">{nudgeMsg}</p>}

      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]">{error}</p>}

      {poll.winnerOptionId && (
        <div className="mb-4 max-w-2xl rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-ink)]">Official Wheel Winner</p>
          <p className="font-display mt-0.5 text-lg font-semibold text-[var(--ink)]">
            {poll.options.find((o) => o.id === poll.winnerOptionId)?.optionText || 'Selected'}
          </p>
        </div>
      )}

      {!closed && (
        <div className="mb-4 max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--ink-muted)]">
          {poll.myVetoAvailable
            ? 'You have 1 Golden Veto available this month — use it to block a dealbreaker option.'
            : 'Your Golden Veto is recharging (1 veto allowed every 30 days).'}
        </div>
      )}

      <div className="sticker-card max-w-2xl space-y-4">
        {poll.options.map((option) => {
          const pct = poll.totalVotes ? Math.round((option.votes / poll.totalVotes) * 100) : 0
          const active = poll.votedOptionId === option.id
          const isWinner = poll.winnerOptionId === option.id
          const vetoed = (option.vetoedBy?.length ?? 0) > 0

          return (
            <div key={option.id} className={`rounded-xl border p-2.5 transition ${isWinner ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]/50' : vetoed ? 'border-[var(--danger)]/30 bg-[var(--danger-soft)]/40' : 'border-[var(--line)] bg-[var(--surface-2)]/50'}`}>
              <button
                onClick={() => vote(option.id)}
                disabled={saving || closed || vetoed}
                className={`btn-squishy relative w-full justify-between overflow-hidden rounded-xl px-4 py-3 text-left ${active ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--primary)]/50'}`}
              >
                <span className="absolute inset-y-0 left-0 bg-[var(--primary-soft)]/75 transition-all" style={{ width: `${pct}%` }} aria-hidden="true" />
                <span className="relative flex items-center gap-2 font-semibold">
                  {active && <Check className="h-4 w-4 text-[var(--primary)]" />}
                  <span className={vetoed ? 'line-through opacity-60' : ''}>{option.optionText}</span>
                  {isWinner && <span className="rubber-stamp border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent-ink)]">Winner</span>}
                  {vetoed && <span className="rubber-stamp border-[var(--danger)]/50 bg-[var(--danger-soft)] text-[var(--danger)]">Vetoed</span>}
                </span>
                <span className="relative text-xs font-semibold text-[var(--ink-muted)]">{pct}% · {option.votes}</span>
              </button>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-1">
                  {STICKERS.map((emoji) => {
                    const stat = option.reactions?.find((r) => r.emoji === emoji)
                    const mine = option.myReaction === emoji
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => react(option.id, emoji)}
                        aria-label={`React ${emoji} to ${option.optionText}`}
                        className={`rounded-full border px-2 py-0.5 text-xs font-semibold transition ${mine ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]'}`}
                      >
                        {emoji}{stat ? ` ${stat.count}` : ''}
                      </button>
                    )
                  })}
                </div>

                {!closed && poll.myVetoAvailable && !vetoed && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => dropVeto(option.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--danger)] hover:opacity-90"
                  >
                    <ShieldAlert className="h-3 w-3" /> Golden Veto
                  </button>
                )}
              </div>
            </div>
          )
        })}

        <p className="text-xs font-medium text-[var(--ink-muted)]">
          {closed ? 'This poll is closed.' : 'Tap an option to vote, pin sticker reactions, or spin the wheel to settle a deadlock.'}
        </p>
      </div>

      <Modal open={wheelOpen} onClose={() => setWheelOpen(false)} title="Tie-Breaker Spin Wheel">
        <div className="mb-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setWheelMode('ties')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${wheelMode === 'ties' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--primary-soft)] text-[var(--primary-hover)]'}`}
          >
            Tied / Top options
          </button>
          <button
            type="button"
            onClick={() => setWheelMode('all')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${wheelMode === 'all' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--primary-soft)] text-[var(--primary-hover)]'}`}
          >
            All active options
          </button>
        </div>
        <SpinWheel
          items={wheelItems}
          spinLabel="Spin the wheel"
          confirmLabel={canLock ? 'Lock as official winner' : undefined}
          onConfirm={canLock ? lockWheelWinner : undefined}
          busy={saving}
        />
        {!canLock && (
          <p className="mt-3 text-center text-xs font-medium text-[var(--ink-muted)]">
            Practice spin! Only the poll creator can lock the official winner.
          </p>
        )}
      </Modal>
    </>
  )
}
