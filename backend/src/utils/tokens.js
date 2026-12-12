import crypto from 'node:crypto'

/** A random, unguessable token (256 bits) that is safe to put in a cookie or link. */
export const generateToken = () => crypto.randomBytes(32).toString('base64url')

/** We only ever store this hash, never the token itself. */
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')
