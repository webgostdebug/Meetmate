import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Plus, Sparkles, Receipt, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import SpinWheel from '../components/SpinWheel'
import { api, errorInfo } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { launchConfetti } from '../utils/confetti'

export default function Expenses() {
  const { id } = useParams()
  const { user } = useAuth()
  const [group, setGroup] = useState(null)
  const [expenses, setExpenses] = useState([])
  const [form, setForm] = useState({ description: '', amount: '', outingId: '' })
  const [splitMode, setSplitMode] = useState('even') // 'even' | 'itemized'
  const [items, setItems] = useState([{ name: '', price: '' }])
  const [open, setOpen] = useState(false)
  const [rouletteOpen, setRouletteOpen] = useState(false)
  const [treatForm, setTreatForm] = useState({ description: 'Coffee & Snacks Round', amount: '', outingId: '' })
  const [pickedHero, setPickedHero] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [groupResponse, expensesResponse] = await Promise.all([api.get(`/groups/${id}`), api.get(`/groups/${id}/expenses`)])
      setGroup(groupResponse.data.group)
      setExpenses(expensesResponse.data.expenses)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true
    Promise.all([api.get(`/groups/${id}`), api.get(`/groups/${id}/expenses`)])
      .then(([groupResponse, expensesResponse]) => {
        if (!active) return
        setGroup(groupResponse.data.group)
        setExpenses(expensesResponse.data.expenses)
      })
      .catch((err) => { if (active) setError(errorInfo(err).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  const addExpense = async (event) => {
    event.preventDefault()
    setSaving(true); setError('')
    try {
      if (splitMode === 'itemized') {
        const cleanItems = items
          .map((it) => ({ name: it.name.trim(), price: Number(it.price), claimedByIds: [user.id] }))
          .filter((it) => it.name && it.price > 0)
        if (!cleanItems.length) {
          setError('Add at least one receipt item with a valid price.')
          setSaving(false)
          return
        }
        const total = cleanItems.reduce((s, it) => s + it.price, 0)
        await api.post(`/groups/${id}/expenses`, {
          description: form.description,
          amount: total,
          outingId: form.outingId || null,
          items: cleanItems,
        })
      } else {
        await api.post(`/groups/${id}/expenses`, {
          description: form.description,
          amount: Number(form.amount),
          outingId: form.outingId || null,
        })
      }
      setForm({ description: '', amount: '', outingId: '' })
      setItems([{ name: '', price: '' }])
      setOpen(false)
      await load()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const toggleClaimItem = async (expenseId, itemId) => {
    setError('')
    try {
      await api.put(`/expenses/${expenseId}/items/${itemId}/claim`)
      await load()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const saveTreatHero = async (hero) => {
    if (!treatForm.amount || Number(treatForm.amount) <= 0) {
      setError('Enter the bill amount before saving the Treat Hero!')
      return
    }
    setSaving(true); setError('')
    try {
      await api.post(`/groups/${id}/expenses`, {
        description: treatForm.description || 'Treat Roulette Round',
        amount: Number(treatForm.amount),
        outingId: treatForm.outingId || null,
        isLuckyDraw: true,
        treatedBy: hero.id,
      })
      setTreatForm({ description: 'Coffee & Snacks Round', amount: '', outingId: '' })
      setPickedHero(null)
      setRouletteOpen(false)
      launchConfetti(48)
      await load()
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setSaving(false)
    }
  }

  const setSettled = async (expense, share) => {
    setError('')
    try {
      await api.patch(`/expenses/${expense.id}/shares/${share.id}`, { settled: !share.settledAt })
      if (!share.settledAt) launchConfetti(24)
      await load()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const deleteExpense = async (expenseId) => {
    if (!window.confirm('Delete this expense?')) return
    setError('')
    try {
      await api.delete(`/expenses/${expenseId}`)
      await load()
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const wheelMembers = useMemo(
    () => (group?.members ?? []).map((m) => ({ id: m.userId, label: m.user.name })),
    [group],
  )

  const memberNames = useMemo(
    () => Object.fromEntries((group?.members ?? []).map((m) => [m.userId, m.user.name.split(' ')[0]])),
    [group],
  )

  if (loading) return <p className="text-sm font-bold text-slate-500">Loading expenses...</p>

  return (
    <>
      <PageHeader title={group ? `${group.name} expenses` : 'Expenses'} subtitle="Split evenly, split by receipt items, or spin Treat Roulette."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setPickedHero(null); setRouletteOpen(true) }}
              disabled={!wheelMembers.length}
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-ink)]" /> Treat Roulette
            </button>
            <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add expense</button>
          </div>
        } />
      {error && <p role="alert" className="mb-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]">{error}</p>}

      {expenses.length ? <div className="space-y-4">{expenses.map((expense) => (
        <section key={expense.id} className={`sticker-card ${expense.isLuckyDraw ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/30' : ''}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-[var(--ink)]">{expense.description}</h2>
                {expense.isLuckyDraw && <span className="rubber-stamp border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent-ink)]">🍩 Treat Hero</span>}
                {expense.items?.length > 0 && <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary-hover)]">Itemized</span>}
              </div>
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {expense.isLuckyDraw ? `Treated by ${expense.payer.name}` : `Paid by ${expense.payer.name}`}
                {expense.outing ? ` · ${expense.outing.title}` : ''} · {new Date(expense.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold text-[var(--primary)]">₹{expense.amount}</span>
              {expense.payer.id === user.id && (
                <button type="button" onClick={() => deleteExpense(expense.id)} aria-label={`Delete ${expense.description}`} className="text-[var(--ink-muted)] hover:text-[var(--danger)]">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {expense.items?.length > 0 && (
            <div className="mt-3 rounded-xl bg-[var(--surface-2)] p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--primary-hover)]">Tap items you ate to split:</p>
              <ul className="space-y-1.5">
                {expense.items.map((item) => {
                  const mine = item.claimedByIds?.includes(user.id)
                  const names = (item.claimedByIds ?? []).map((uid) => memberNames[uid] || 'Member').join(', ')
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-2 text-xs">
                      <button type="button" onClick={() => toggleClaimItem(expense.id, item.id)}
                        className={`rounded-xl border px-2.5 py-1 font-semibold transition ${mine ? 'border-[var(--primary)] bg-[var(--primary)] text-white' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]'}`}>
                        {mine ? '✓ ' : '+ '}{item.name} · ₹{item.price}
                      </button>
                      <span className="font-medium text-[var(--ink-muted)]">{names || 'Unclaimed'}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {!expense.isLuckyDraw && (
            <ul className="mt-4 divide-y divide-[var(--line)]">{expense.shares.map((share) => {
              const canPayUpi = !share.settledAt && share.userId === user.id && expense.payer.id !== user.id && expense.payer.upiId
              const upiHref = canPayUpi
                ? `upi://pay?pa=${encodeURIComponent(expense.payer.upiId)}&pn=${encodeURIComponent(expense.payer.name)}&am=${share.amount}&cu=INR&tn=${encodeURIComponent(expense.description)}`
                : null
              return (
                <li key={share.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-[var(--ink)]">{share.user.name} owes ₹{share.amount}</span>
                  <div className="flex items-center gap-2">
                    {upiHref && (
                      <a href={upiHref} className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-hover)] hover:opacity-90">
                        Pay ₹{share.amount} via UPI
                      </a>
                    )}
                    <button onClick={() => setSettled(expense, share)} className={`text-xs font-semibold ${share.settledAt ? 'text-[var(--success)]' : 'text-[var(--primary)] hover:underline'}`}>
                      {share.settledAt ? 'Settled · mark unpaid' : 'Mark settled'}
                    </button>
                  </div>
                </li>
              )
            })}</ul>
          )}
        </section>
      ))}</div> : <div className="card text-sm text-[var(--ink-muted)]">No expenses recorded. Add one or spin Treat Roulette!</div>}

      <Modal open={open} onClose={() => setOpen(false)} title="Add a shared expense">
        <div className="mb-4 flex gap-2">
          <button type="button" onClick={() => setSplitMode('even')} className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${splitMode === 'even' ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : 'border-[var(--line)] text-[var(--ink-muted)]'}`}>
            Even Split
          </button>
          <button type="button" onClick={() => setSplitMode('itemized')} className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${splitMode === 'itemized' ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-hover)]' : 'border-[var(--line)] text-[var(--ink-muted)]'}`}>
            <Receipt className="mr-1 inline h-3.5 w-3.5" /> Itemized Receipt
          </button>
        </div>

        <form onSubmit={addExpense} className="space-y-4">
          <FormField id="expense-description" label="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
          {splitMode === 'even' ? (
            <FormField id="expense-amount" label="Total amount (₹)" type="number" min="1" step="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required />
          ) : (
            <div className="space-y-2">
              <span className="label">Receipt items (everyone ticks what they ate)</span>
              {items.map((item, idx) => (
                <div key={idx} className="flex gap-2">
                  <input className="input flex-1" placeholder="Item (e.g. Pizza)" value={item.name}
                    onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} required />
                  <input className="input w-24" type="number" min="1" placeholder="₹" value={item.price}
                    onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x)))} required />
                  {items.length > 1 && (
                    <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} className="text-[var(--ink-muted)] hover:text-[var(--danger)]" aria-label="Remove item">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={() => setItems((prev) => [...prev, { name: '', price: '' }])} className="text-xs font-semibold text-[var(--primary)] hover:underline">
                + Add another item
              </button>
            </div>
          )}
          <label className="block"><span className="label">Related outing (optional)</span><select className="input" value={form.outingId} onChange={(event) => setForm({ ...form, outingId: event.target.value })}>
            <option value="">General group expense</option>{group?.outings.map((outing) => <option key={outing.id} value={outing.id}>{outing.title}</option>)}
          </select></label>
          <button className="btn-primary w-full" disabled={saving}>{saving ? 'Saving...' : 'Save expense'}</button>
        </form>
      </Modal>

      <Modal open={rouletteOpen} onClose={() => setRouletteOpen(false)} title="Treat Roulette">
        <div className="space-y-4">
          <p className="text-xs font-medium text-[var(--ink-muted)]">Spin to randomly pick one squad member to cover the whole bill &amp; earn the 🍩 Treat Hero award!</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="treat-desc" label="What's the treat?" value={treatForm.description} onChange={(e) => setTreatForm({ ...treatForm, description: e.target.value })} required />
            <FormField id="treat-amt" label="Bill amount (₹)" type="number" min="1" step="1" value={treatForm.amount} onChange={(e) => setTreatForm({ ...treatForm, amount: e.target.value })} required />
          </div>
          <SpinWheel
            items={wheelMembers}
            spinLabel="Spin for Treat Hero! 🍩"
            onPick={(hero) => setPickedHero(hero)}
            confirmLabel={pickedHero ? `Confirm ${pickedHero.label.split(' ')[0]} treats! 🍩` : undefined}
            onConfirm={saveTreatHero}
            busy={saving}
          />
        </div>
      </Modal>
    </>
  )
}
