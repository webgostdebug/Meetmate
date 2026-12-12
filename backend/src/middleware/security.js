import rateLimit from 'express-rate-limit'
import { HttpError } from '../utils/httpError.js'

/** Blocks cross-site form posts: any write request that names an Origin must come from our frontend. */
export function originCheck(allowedOrigin) {
  const allowed = new URL(allowedOrigin).origin
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
    const origin = req.get('origin')
    if (origin && origin !== allowed) throw new HttpError(403, 'Request blocked: unexpected origin.')
    next()
  }
}

/** Limits repeated login/register attempts from one IP. */
export function authLimiter({ max = 10, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.')),
  })
}
