import bcrypt from 'bcryptjs'
import { generateToken, hashToken } from '../utils/tokens.js'
import { conflict, unauthorized, badRequest } from '../utils/httpError.js'

const BCRYPT_COST = 12
const DAY_MS = 24 * 60 * 60 * 1000

// The ONLY user fields that may ever leave the server. Never includes passwordHash.
export const USER_PUBLIC = { id: true, name: true, email: true, avatarUrl: true, city: true, latitude: true, longitude: true, maxBudget: true, dealbreakers: true, upiId: true, createdAt: true }

// Compared against when an email is unknown, so "no such user" takes as long as "wrong password".
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST)

export function createAuthService({ prisma, config }) {
  async function startSession(userId) {
    const token = generateToken()
    const expiresAt = new Date(Date.now() + config.SESSION_DAYS * DAY_MS)
    await prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } })
    await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }) // tidy old sessions
    return { token, expiresAt }
  }

  return {
    startSession,

    async register({ name, email, password }) {
      const existing = await prisma.user.findUnique({ where: { email } })
      if (existing) throw conflict('An account with this email already exists.', { email: 'This email is already registered.' })
      const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
      let user
      try {
        user = await prisma.user.create({ data: { name, email, passwordHash }, select: USER_PUBLIC })
      } catch (err) {
        if (err?.code === 'P2002') throw conflict('An account with this email already exists.', { email: 'This email is already registered.' })
        throw err
      }
      return { user, session: await startSession(user.id) }
    },

    async login({ email, password }) {
      const record = await prisma.user.findUnique({ where: { email } })
      const ok = await bcrypt.compare(password, record?.passwordHash ?? DUMMY_HASH)
      if (!record || !ok) throw unauthorized('Invalid email or password.') // same message for both cases
      const user = await prisma.user.findUnique({ where: { id: record.id }, select: USER_PUBLIC })
      return { user, session: await startSession(user.id) }
    },

    async logout(token) {
      if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
    },

    /** Returns the public user for a session token, or null if the token is unknown/expired. */
    async userFromToken(token) {
      if (!token || typeof token !== 'string') return null
      const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) } })
      if (!session) return null
      if (session.expiresAt <= new Date()) {
        await prisma.session.deleteMany({ where: { id: session.id } })
        return null
      }
      const user = await prisma.user.findUnique({ where: { id: session.userId }, select: USER_PUBLIC })
      return user ? { user, sessionId: session.id } : null
    },

    async updateProfile(userId, sessionId, { name, avatarUrl, city, latitude, longitude, maxBudget, dealbreakers, upiId, currentPassword, newPassword }) {
      const data = {}
      if (name !== undefined) data.name = name
      if (avatarUrl !== undefined) data.avatarUrl = avatarUrl
      if (city !== undefined) data.city = city
      if (latitude !== undefined) data.latitude = latitude
      if (longitude !== undefined) data.longitude = longitude
      if (maxBudget !== undefined) data.maxBudget = maxBudget
      if (dealbreakers !== undefined) data.dealbreakers = dealbreakers
      if (upiId !== undefined) data.upiId = upiId || null
      if (newPassword) {
        const record = await prisma.user.findUnique({ where: { id: userId } })
        if (!(await bcrypt.compare(currentPassword, record.passwordHash))) throw badRequest('Current password is incorrect.', { currentPassword: 'Current password is incorrect.' })
        data.passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST)
      }
      const user = await prisma.user.update({ where: { id: userId }, data, select: USER_PUBLIC })
      if (newPassword) await prisma.session.deleteMany({ where: { userId, NOT: { id: sessionId } } }) // log out other devices
      return user
    },
  }
}
