// A tiny in-memory stand-in for the Prisma client, used ONLY by tests.
// It supports just the calls the auth code makes, and mimics Prisma's `select` and unique-email error.
import crypto from 'node:crypto'

const pick = (obj, select) => {
  if (!obj) return obj
  if (!select) return { ...obj }
  return Object.fromEntries(Object.entries(select).filter(([, v]) => v).map(([k]) => [k, obj[k]]))
}

export function createFakePrisma() {
  const db = { users: [], sessions: [] }

  const matchSession = (s, w) => {
    if (w.id && s.id !== w.id) return false
    if (w.tokenHash && s.tokenHash !== w.tokenHash) return false
    if (w.userId && s.userId !== w.userId) return false
    if (w.expiresAt?.lt && !(s.expiresAt < w.expiresAt.lt)) return false
    if (w.NOT?.id && s.id === w.NOT.id) return false
    return true
  }

  return {
    _db: db,
    user: {
      async findUnique({ where, select }) {
        const u = db.users.find((x) => (where.email ? x.email === where.email : x.id === where.id))
        return pick(u, select)
      },
      async create({ data, select }) {
        if (db.users.some((u) => u.email === data.email)) throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' })
        const u = { id: crypto.randomUUID(), avatarUrl: null, createdAt: new Date(), ...data }
        db.users.push(u)
        return pick(u, select)
      },
      async update({ where, data, select }) {
        const u = db.users.find((x) => x.id === where.id)
        Object.assign(u, data)
        return pick(u, select)
      },
    },
    session: {
      async create({ data }) {
        const s = { id: crypto.randomUUID(), createdAt: new Date(), ...data }
        db.sessions.push(s)
        return s
      },
      async findUnique({ where }) {
        return db.sessions.find((s) => s.tokenHash === where.tokenHash) ?? null
      },
      async deleteMany({ where }) {
        const before = db.sessions.length
        db.sessions = db.sessions.filter((s) => !matchSession(s, where))
        return { count: before - db.sessions.length }
      },
    },
  }
}
