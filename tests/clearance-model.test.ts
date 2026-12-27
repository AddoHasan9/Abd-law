import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { activityHint, describe as info, reminderFor, stageOf, type Clearance } from '../lib/clearance/model'

const T = '2026-12-27'
const c = (o: Partial<Clearance> = {}): Clearance => ({ company_id: 'x', required: true, authority: 'interior', receipt_date: null, letter_date: null, letter_no: null, last_check: null, approved_date: null, notes: null, ...o })

describe('clearance stages', () => {
  it('follows the path', () => {
    assert.equal(stageOf(null, T, T), 'unknown')
    assert.equal(stageOf(c({ required: false }), T, T), 'none')
    assert.equal(stageOf(c(), null, T), 'cert')
    assert.equal(stageOf(c(), '2026-12-20', T), 'receipt')
    assert.equal(stageOf(c({ receipt_date: T }), T, T), 'letter')
    assert.equal(stageOf(c({ receipt_date: T, letter_date: T, approved_date: T }), T, T), 'approved')
  })
  it('waiting until day 30, check through day 40, then late', () => {
    const at = (letter_date: string) => stageOf(c({ receipt_date: '2026-10-01', letter_date }), '2026-10-01', T)
    assert.equal(at('2026-11-28'), 'waiting') // 29
    assert.equal(at('2026-11-27'), 'check') // 30
    assert.equal(at('2026-11-17'), 'check') // 40
    assert.equal(at('2026-11-16'), 'late') // 41
  })
  it('every stage has text', () => { for (const s of ['unknown', 'none', 'cert', 'receipt', 'letter', 'waiting', 'check', 'late', 'approved'] as const) assert.ok(info(c({ letter_date: '2026-12-01' }), s, T).title) })
})

describe('clearance reminder', () => {
  const due = (o: Partial<Clearance>, cert: string | null = '2026-12-01') => reminderFor(c(o), cert, 'شركة', T)?.due ?? null
  it('never lands in the past, so it is never silenced', () => {
    assert.equal(due({}), T)
    assert.equal(due({ receipt_date: '2026-12-10' }), T)
    assert.equal(due({ receipt_date: '2026-10-01', letter_date: '2026-10-02' }), T)
  })
  it('waits 30 days after the letter', () => assert.equal(due({ receipt_date: '2026-12-20', letter_date: '2026-12-20' }), '2027-01-19'))
  it('comes back 3 days after a check', () => assert.equal(due({ receipt_date: '2026-11-01', letter_date: '2026-11-10', last_check: T }), '2026-12-30'))
  it('an early check does not shorten the 30 days', () => assert.equal(due({ receipt_date: '2026-12-20', letter_date: '2026-12-20', last_check: '2026-12-25' }), '2027-01-19'))
  it('nothing before the certificate, when not needed, or after approval', () => {
    assert.equal(due({}, null), null)
    assert.equal(due({ required: false, letter_date: '2026-11-01' }), null)
    assert.equal(due({ receipt_date: T, letter_date: T, approved_date: T }), null)
  })
})

describe('activity hint', () => {
  it('spots the activities the office named', () => {
    for (const t of ['شركة النور للبرمجيات', 'تجارة الالكترونيات', 'خدمات إذاعية', 'الإعلام والنشر']) assert.ok(activityHint(t), t)
    for (const t of ['تجارة عامة ومقاولات', 'النقل البري', '', null]) assert.equal(activityHint(t), null)
  })
})
