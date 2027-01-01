import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { newPassword } from '../lib/auth/new-password'

describe('newPassword', () => {
  it('is long enough, readable, and never repeats', () => {
    const many = Array.from({ length: 500 }, () => newPassword())
    for (const p of many) assert.match(p, /^[a-hj-km-np-z]{4}-[2-9]{4}-[a-hj-km-np-z]{4}$/)
    assert.equal(new Set(many).size, many.length)
  })
})
