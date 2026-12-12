import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import { createFakePrisma } from './fakePrisma.js'

const FRONTEND = 'http://localhost:5173'
let server, base, prisma

const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: 'unused', FRONTEND_URL: FRONTEND, SESSION_DAYS: '14' })

before(async () => {
  prisma = createFakePrisma()
  const app = createApp({ prisma, config, limiterOptions: { max: 1000 } })
  await new Promise((r) => { server = app.listen(0, r) })
  base = `http://localhost:${server.address().port}/api`
})
after(() => server.close())
beforeEach(() => { prisma._db.users.length = 0; prisma._db.sessions.length = 0 })

// helper: JSON request, optional cookie, returns { status, body, cookie }
async function call(method, path, { body, cookie, origin = FRONTEND, raw } = {}) {
  const headers = { Origin: origin }
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  const res = await fetch(base + path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) })
  const text = await res.text()
  const setCookie = res.headers.get('set-cookie')
  return { status: res.status, body: text ? JSON.parse(text) : null, setCookie, cookie: setCookie?.split(';')[0] }
}
const alice = { name: 'Alice Test', email: 'alice@example.com', password: 'password123' }

test('health check works', async () => {
  const r = await call('GET', '/health')
  assert.equal(r.status, 200)
  assert.equal(r.body.status, 'ok')
})

test('register creates account, sets HttpOnly cookie, never returns password data', async () => {
  const r = await call('POST', '/auth/register', { body: alice })
  assert.equal(r.status, 201)
  assert.equal(r.body.user.email, 'alice@example.com')
  assert.equal(r.body.user.passwordHash, undefined)
  assert.equal(JSON.stringify(r.body).includes('password'), false)
  assert.match(r.setCookie, /mm_session=/)
  assert.match(r.setCookie, /HttpOnly/i)
  assert.match(r.setCookie, /SameSite=Lax/i)
})

test('password is stored hashed and session token is stored hashed', async () => {
  const r = await call('POST', '/auth/register', { body: alice })
  const stored = prisma._db.users[0]
  assert.notEqual(stored.passwordHash, 'password123')
  assert.match(stored.passwordHash, /^\$2[aby]\$12\$/) // bcrypt, cost 12
  const rawToken = r.cookie.split('=')[1]
  assert.equal(prisma._db.sessions.some((s) => s.tokenHash === rawToken), false)
  assert.equal(prisma._db.sessions[0].tokenHash.length, 64) // sha-256 hex
})

test('email is normalised to lowercase and duplicates are rejected (case-insensitive)', async () => {
  await call('POST', '/auth/register', { body: { ...alice, email: '  ALICE@Example.com ' } })
  assert.equal(prisma._db.users[0].email, 'alice@example.com')
  const dup = await call('POST', '/auth/register', { body: alice })
  assert.equal(dup.status, 409)
  assert.ok(dup.body.fields.email)
})

test('register validates input with per-field messages', async () => {
  const r = await call('POST', '/auth/register', { body: { name: 'A', email: 'nope', password: 'short' } })
  assert.equal(r.status, 422)
  assert.ok(r.body.fields.name && r.body.fields.email && r.body.fields.password)
  const long = await call('POST', '/auth/register', { body: { ...alice, password: 'x'.repeat(73) } })
  assert.equal(long.status, 422)
  assert.equal(prisma._db.users.length, 0)
})

test('login works, and wrong password / unknown email give the SAME generic error', async () => {
  await call('POST', '/auth/register', { body: alice })
  const ok = await call('POST', '/auth/login', { body: { email: 'ALICE@example.com', password: 'password123' } })
  assert.equal(ok.status, 200)
  assert.ok(ok.cookie)
  const wrong = await call('POST', '/auth/login', { body: { email: 'alice@example.com', password: 'wrongpass1' } })
  const unknown = await call('POST', '/auth/login', { body: { email: 'ghost@example.com', password: 'password123' } })
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.deepEqual(wrong.body, unknown.body)
  assert.equal(wrong.setCookie, null)
})

test('/users/me requires a valid session', async () => {
  assert.equal((await call('GET', '/users/me')).status, 401)
  assert.equal((await call('GET', '/users/me', { cookie: 'mm_session=totally-fake' })).status, 401)
  const reg = await call('POST', '/auth/register', { body: alice })
  const me = await call('GET', '/users/me', { cookie: reg.cookie })
  assert.equal(me.status, 200)
  assert.equal(me.body.user.name, 'Alice Test')
  assert.equal(me.body.user.passwordHash, undefined)
})

test('expired sessions are rejected', async () => {
  const reg = await call('POST', '/auth/register', { body: alice })
  prisma._db.sessions[0].expiresAt = new Date(Date.now() - 1000)
  assert.equal((await call('GET', '/users/me', { cookie: reg.cookie })).status, 401)
  assert.equal(prisma._db.sessions.length, 0) // cleaned up
})

test('logout ends the session on the server (old cookie stops working)', async () => {
  const reg = await call('POST', '/auth/register', { body: alice })
  const out = await call('POST', '/auth/logout', { cookie: reg.cookie })
  assert.equal(out.status, 204)
  assert.equal((await call('GET', '/users/me', { cookie: reg.cookie })).status, 401)
})

test('one user cannot see another user\'s profile', async () => {
  const a = await call('POST', '/auth/register', { body: alice })
  const b = await call('POST', '/auth/register', { body: { name: 'Bob Test', email: 'bob@example.com', password: 'password123' } })
  assert.equal((await call('GET', '/users/me', { cookie: a.cookie })).body.user.email, 'alice@example.com')
  assert.equal((await call('GET', '/users/me', { cookie: b.cookie })).body.user.email, 'bob@example.com')
})

test('profile update: name changes; unknown / dangerous fields are rejected', async () => {
  const reg = await call('POST', '/auth/register', { body: alice })
  const ok = await call('PATCH', '/users/me', { cookie: reg.cookie, body: { name: 'Alice Renamed' } })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.user.name, 'Alice Renamed')
  const location = await call('PATCH', '/users/me', { cookie: reg.cookie, body: { city: 'Chennai', latitude: 13.08, longitude: 80.27 } })
  assert.equal(location.status, 200)
  assert.equal(location.body.user.city, 'Chennai')
  assert.equal(location.body.user.latitude, 13.08)
  assert.equal((await call('PATCH', '/users/me', { cookie: reg.cookie, body: { latitude: 13.08 } })).status, 422)
  for (const bad of [{ email: 'evil@x.com' }, { passwordHash: 'x' }, { id: 'abc' }, {}]) {
    assert.equal((await call('PATCH', '/users/me', { cookie: reg.cookie, body: bad })).status, 422)
  }
  assert.equal(prisma._db.users[0].email, 'alice@example.com')
})

test('password change needs the current password, then logs out other devices', async () => {
  await call('POST', '/auth/register', { body: alice })
  const phone = await call('POST', '/auth/login', { body: { email: alice.email, password: alice.password } })
  const laptop = await call('POST', '/auth/login', { body: { email: alice.email, password: alice.password } })
  assert.equal((await call('PATCH', '/users/me', { cookie: laptop.cookie, body: { newPassword: 'newpassword1' } })).status, 422)
  assert.equal((await call('PATCH', '/users/me', { cookie: laptop.cookie, body: { currentPassword: 'WRONG', newPassword: 'newpassword1' } })).status, 400)
  assert.equal((await call('PATCH', '/users/me', { cookie: laptop.cookie, body: { currentPassword: 'password123', newPassword: 'newpassword1' } })).status, 200)
  assert.equal((await call('GET', '/users/me', { cookie: laptop.cookie })).status, 200) // this device stays logged in
  assert.equal((await call('GET', '/users/me', { cookie: phone.cookie })).status, 401) // other device logged out
  assert.equal((await call('POST', '/auth/login', { body: { email: alice.email, password: 'password123' } })).status, 401)
  assert.equal((await call('POST', '/auth/login', { body: { email: alice.email, password: 'newpassword1' } })).status, 200)
})

test('requests from another website\'s origin are blocked', async () => {
  const r = await call('POST', '/auth/register', { body: alice, origin: 'https://evil.example' })
  assert.equal(r.status, 403)
  assert.equal(prisma._db.users.length, 0)
})

test('malformed JSON and unknown routes return clean errors', async () => {
  assert.equal((await call('POST', '/auth/login', { raw: '{not json' })).status, 400)
  assert.equal((await call('GET', '/nothing-here')).status, 404)
})

test('login/register are rate limited', async () => {
  const { createApp: make } = await import('../src/app.js')
  const limited = make({ prisma: createFakePrisma(), config, limiterOptions: { max: 3 } })
  const s = await new Promise((r) => { const x = limited.listen(0, () => r(x)) })
  try {
    const url = `http://localhost:${s.address().port}/api/auth/login`
    const codes = []
    for (let i = 0; i < 5; i++) {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: FRONTEND }, body: JSON.stringify({ email: 'a@b.com', password: 'whatever1' }) })
      codes.push(res.status)
    }
    assert.deepEqual(codes, [401, 401, 401, 429, 429])
  } finally { s.close() }
})

test('config loader reports missing settings clearly', () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL/)
})
