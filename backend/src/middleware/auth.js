import { unauthorized } from '../utils/httpError.js'

export const SESSION_COOKIE = 'mm_session'

export function createAuthMiddleware(authService) {
  return async function requireAuth(req, _res, next) {
    const found = await authService.userFromToken(req.cookies?.[SESSION_COOKIE])
    if (!found) throw unauthorized()
    req.user = found.user
    req.sessionId = found.sessionId
    next()
  }
}
