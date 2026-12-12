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
        emoji="🗳️"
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
              className="btn-secondary border-amber-300 bg-sunny/50 text-amber-900 hover:bg-sunny"
              onClick={() => { setWheelMode(hasTie ? 'ties' : 'all'); setWheelOpen(true) }}
            >
              <Sparkles className="h-4 w-4" /> {hasTie ? 'Break tie with wheel! 🎡' : 'Spin Wheel 🎡'}
            </button>
            {canLock && poll.status === 'ACTIVE' && (
              <button className="btn-secondary" disabled={saving} onClick={closePoll}>Close poll</button>
            )}
            {canLock && (
              <button type="button" className="btn-secondary border-rose-200 text-rose-700 hover:bg-rose-50" disabled={saving} onClick={deletePoll} aria-label="Delete poll">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        }
      />

      {nudgeMsg && <p className="mb-4 rounded-2xl bg-brand-100 px-4 py-2.5 text-sm font-extrabold text-brand-900">{nudgeMsg}</p>}

      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}

      {poll.winnerOptionId && (
        <div className="mb-4 max-w-2xl rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-sunny/70 to-peach/60 px-5 py-4 shadow-sm">
          <p className="text-xs font-black uppercase tracking-wider text-amber-900">🏆 Official Wheel Winner</p>
          <p className="mt-0.5 text-lg font-black text-slate-900">
            {poll.options.find((o) => o.id === poll.winnerOptionId)?.optionText || 'Selected'}
          </p>
        </div>
      )}

      {!closed && (
        <div className="mb-4 max-w-2xl rounded-2xl border-2 border-brand-100 bg-white/80 px-4 py-2.5 text-xs font-bold text-slate-600">
          {poll.myVetoAvailable
            ? '🛡️ You have 1 Golden Veto available this month — use it to block a dealbreaker option!'
            : '⏳ Your Golden Veto is recharging (1 veto allowed every 30 days).'}
        </div>
      )}

      <div className="sticker-card max-w-2xl space-y-4">
        {poll.options.map((option) => {
          const pct = poll.totalVotes ? Math.round((option.votes / poll.totalVotes) * 100) : 0
          const active = poll.votedOptionId === option.id
          const isWinner = poll.winnerOptionId === option.id
          const vetoed = (option.vetoedBy?.length ?? 0) > 0

          return (
            <div key={option.id} className={`rounded-2xl border-2 p-2.5 transition ${isWinner ? 'border-amber-400 bg-sunny/30' : vetoed ? 'border-rose-200 bg-rose-50/40' : 'border-brand-50 bg-brand-50/20'}`}>
              <button
                onClick={() => vote(option.id)}
                disabled={saving || closed || vetoed}
                className={`btn-squishy relative w-full justify-between overflow-hidden rounded-xl px-4 py-3 text-left ${active ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-800 hover:border-brand-300'}`}
              >
                <span className="absolute inset-y-0 left-0 bg-brand-100/75 transition-all" style={{ width: `${pct}%` }} aria-hidden="true" />
                <span className="relative flex items-center gap-2 font-extrabold">
                  {active && <Check className="h-4 w-4 text-brand-700" />}
                  <span className={vetoed ? 'line-through opacity-60' : ''}>{option.optionText}</span>
                  {isWinner && <span className="rubber-stamp border-amber-500 bg-sunny text-amber-900">🏆 Winner</span>}
                  {vetoed && <span className="rubber-stamp border-rose-500 bg-rose-100 text-rose-700">🚫 Vetoed</span>}
                </span>
                <span className="relative text-xs font-black text-slate-600">{pct}% · {option.votes}</span>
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
                        className={`rounded-full border px-2 py-0.5 text-xs font-extrabold transition hover:scale-105 ${mine ? 'border-brand-400 bg-brand-100 text-brand-900' : 'border-slate-200 bg-white text-slate-600'}`}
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
                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-black text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="h-3 w-3" /> Golden Veto
                  </button>
                )}
              </div>
            </div>
          )
        })}

        <p className="text-xs font-semibold text-slate-500">
          {closed ? 'This poll is closed.' : 'Tap an option to vote, pin sticker reactions, or spin the wheel to settle a deadlock!'}
        </p>
      </div>

      <Modal open={wheelOpen} onClose={() => setWheelOpen(false)} title="🎡 Tie-Breaker Spin Wheel">
        <div className="mb-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setWheelMode('ties')}
            className={`rounded-full px-3 py-1 text-xs font-extrabold ${wheelMode === 'ties' ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'}`}
          >
            Tied / Top options
          </button>
          <button
            type="button"
            onClick={() => setWheelMode('all')}
            className={`rounded-full px-3 py-1 text-xs font-extrabold ${wheelMode === 'all' ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'}`}
          >
            All active options
          </button>
        </div>
        <SpinWheel
          items={wheelItems}
          spinLabel="Spin the wheel! 🎡"
          confirmLabel={canLock ? '🏆 Lock as official winner' : undefined}
          onConfirm={canLock ? lockWheelWinner : undefined}
          busy={saving}
        />
        {!canLock && (
          <p className="mt-3 text-center text-xs font-semibold text-slate-500">
            Practice spin! Only the poll creator can lock the official winner.
          </p>
        )}
      </Modal>
    </>
  )
}
