import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { offsetOf, settle, wrap } from '../lib/clock/pager-model'
import { clockParts, dateParts, hourText, moonPhase, subsolar, sunAt, RAD } from '../lib/clock/time'

describe('clock pager', () => {
  it('loops both ways by the shortest path', () => {
    assert.equal(wrap(-1, 4), 3)
    assert.equal(offsetOf(0, 3, 4), 1)
    assert.equal(offsetOf(3, 0, 4), -1)
    assert.equal(offsetOf(1, 1.25, 4), -.25)
  })
  it('a short slow drag returns, a flick or half-way drag moves one face only', () => {
    assert.equal(settle(2.2, 0, 2), 2)
    assert.equal(settle(2.55, 0, 2), 3)
    assert.equal(settle(2.15, .0016, 2), 3)
    assert.equal(settle(1.85, -.0016, 2), 1)
    assert.equal(settle(2.9, .02, 2), 3)
  })
})

describe('Baghdad time', () => {
  const t = Date.UTC(2027, 0, 1, 23, 30) // 02:30 فجر 2/1/2027 بغداد
  it('shifts the day and uses a 12-hour clock', () => {
    assert.deepEqual(clockParts(t), { hm: '02:30', sec: '00', period: 'صباحاً' })
    assert.equal(clockParts(Date.UTC(2027, 0, 2, 9, 5)).hm, '12:05')
    assert.match(dateParts(t).greg, /^2 .*2027$/)
    assert.match(dateParts(t).hijri, /1448 هـ$/)
  })
  it('sunrise, sunset and the sun position are right within minutes', () => {
    const s = sunAt(t)
    assert.ok(Math.abs(s.rise - 7.1) < .1 && Math.abs(s.set - 17.1) < .1, `${hourText(s.rise)} ${hourText(s.set)}`)
    assert.ok(s.alt < -40)
    assert.ok(Math.abs(subsolar(Date.UTC(2026, 5, 21, 12)).lat / RAD - 23.4) < .1)
    assert.ok(Math.abs(moonPhase(Date.UTC(2026, 11, 24, 1, 30)) - .5) < .04) // بدر 24/12/2026
  })
})
