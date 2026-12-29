const test = require('node:test')
const assert = require('node:assert/strict')
const { NextRequest, NextResponse } = require('next/server')
const { isAuthRetryableFetchError, AuthRetryableFetchError } = require('@supabase/supabase-js')
const { load } = require('./load.cjs')

const never = () => new Promise(() => {})
const USER = { data: { user: { id: 'u1' } }, error: null }
const { middleware } = (() => {
  const state = {}
  const client = { auth: { getUser: () => state.getUser(state.setAll) }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => state.profile() }) }) }) }
  const mod = load('middleware.ts', {
    'next/server': { NextResponse },
    '@supabase/ssr': { createServerClient: (_url, _key, { cookies }) => { state.setAll = cookies.setAll; return client } },
    '@supabase/supabase-js': { isAuthRetryableFetchError },
    '@/lib/permissions': { isUserRole: r => r === 'admin' },
  })
  return { middleware: (path, { getUser = async () => USER, profile = async () => ({ data: { role: 'admin', active: true }, error: null }), cookie = 'sb-x-auth-token=1' } = {}) => {
    Object.assign(state, { getUser, profile })
    return mod.middleware(new NextRequest('http://localhost' + path, { headers: cookie ? { cookie } : {} }))
  } }
})()
const target = res => { const l = res.headers.get('location'); return l && new URL(l).pathname + new URL(l).search }

test('active account passes; signed-out, disabled and unknown-role accounts go to login', async () => {
  assert.equal((await middleware('/dashboard')).headers.get('x-middleware-next'), '1')
  assert.equal(target(await middleware('/dashboard', { cookie: '' })), '/login')
  assert.equal(target(await middleware('/dashboard?tab=1', { getUser: async () => ({ data: { user: null }, error: new Error('expired') }) })), '/login')
  for (const data of [null, { role: 'admin', active: false }, { role: 'x', active: true }])
    assert.equal(target(await middleware('/dashboard', { profile: async () => ({ data, error: null }) })), '/login?error=account_unavailable')
})

test('a hanging session or profile request is cut off with 503, never let through', async t => {
  for (const slow of [{ getUser: never }, { profile: never }]) {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const pending = middleware('/dashboard', slow)
    await new Promise(r => setImmediate(r))
    t.mock.timers.tick(8000)
    const res = await pending
    t.mock.timers.reset()
    assert.equal(res.status, 503)
    assert.equal(res.headers.get('x-middleware-next'), null)
    assert.equal(target(res), null)
  }
})

test('network failures are not reported as a disabled account', async () => {
  const network = new AuthRetryableFetchError('fetch failed', 0)
  assert.equal((await middleware('/dashboard', { getUser: async () => ({ data: { user: null }, error: network }) })).status, 503)
  assert.equal((await middleware('/dashboard', { getUser: async () => { throw new Error('boom') } })).status, 503)
  assert.equal((await middleware('/dashboard', { profile: async () => ({ data: null, error: { message: 'timeout' } }) })).status, 503)
  assert.equal((await middleware('/reset-password', { getUser: async () => ({ data: { user: null }, error: network }) })).headers.get('x-middleware-next'), '1')
})

test('a session renewed during the check is kept when the request is blocked', async () => {
  const getUser = async setAll => { setAll([{ name: 'sb-x-auth-token', value: 'renewed', options: { path: '/' } }]); return USER }
  for (const profile of [async () => ({ data: null, error: { message: 'timeout' } }), async () => ({ data: null, error: null })]) {
    const res = await middleware('/dashboard', { getUser, profile })
    assert.equal(res.cookies.get('sb-x-auth-token')?.value, 'renewed')
  }
})
