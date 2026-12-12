import { ZodError } from 'zod'
import { HttpError } from '../utils/httpError.js'

export function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, 'Route not found.'))
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const fields = {}
    for (const issue of err.issues) fields[issue.path.join('.') || '_'] ??= issue.message
    return res.status(422).json({ error: 'Please check the highlighted fields.', fields })
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { fields: err.details } : {}) })
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' })
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large.' })
  console.error(`[error] ${req.method} ${req.originalUrl}`, err) // full detail stays in server logs only
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' })
}
