import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { nextBarState, type BarState } from '../lib/tabbar'

const run = (ys: number[], max = 1000) => ys.reduce<BarState>((s, y) => nextBarState(s, y, max), { small: false, from: 0 }).small

describe('bottom bar', () => {
  it('shrinks going down and returns going up', () => {
    assert.equal(run([10, 30, 80]), true)
    assert.equal(run([10, 30, 80, 400, 380]), false)
    assert.equal(run([300, 320, 330]), true)
  })
  it('ignores finger jitter', () => {
    assert.equal(run([300, 295, 299, 293]), true)
  })
  it('the bounce at the end of the page does not bring it back', () => {
    assert.equal(run([500, 1000, 1060, 1010, 1000]), true)
  })
  it('is full at the top', () => { assert.equal(run([500, 0]), false); assert.equal(run([500, -40]), false) })
})
