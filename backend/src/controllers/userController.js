import { updateProfileSchema } from '../validators/auth.js'

export function createUserController({ authService }) {
  return {
    me(req, res) {
      res.json({ user: req.user })
    },
    async updateMe(req, res) {
      const input = updateProfileSchema.parse(req.body)
      const user = await authService.updateProfile(req.user.id, req.sessionId, input)
      res.json({ user })
    },
  }
}
