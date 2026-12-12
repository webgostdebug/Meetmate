import { registerSchema, loginSchema } from '../validators/auth.js'
import { SESSION_COOKIE } from '../middleware/auth.js'

export function createAuthController({ authService, config }) {
  const cookieOptions = (expiresAt) => ({
    httpOnly: true, // JavaScript in the page can never read it
    secure: config.NODE_ENV === 'production', // HTTPS only in production
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })

  return {
    async register(req, res) {
      const input = registerSchema.parse(req.body)
      const { user, session } = await authService.register(input)
      res.cookie(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt))
      res.status(201).json({ user })
    },

    async login(req, res) {
      const input = loginSchema.parse(req.body)
      const { user, session } = await authService.login(input)
      res.cookie(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt))
      res.json({ user })
    },

    async logout(req, res) {
      await authService.logout(req.cookies?.[SESSION_COOKIE])
      res.clearCookie(SESSION_COOKIE, { ...cookieOptions(), expires: undefined })
      res.status(204).end()
    },
  }
}
