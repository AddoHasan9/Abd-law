import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { bucketOf, caseMoney, caseTitle, daysBetween, deadlineFrom, isOpenCase, openSession, pendingAppeal, type CaseSession } from '../lib/cases/model'

const s = (date: string, result: string | null = null, time: string | null = null): CaseSession => ({ id: date, case_id: 'c', session_date: date, session_time: time, purpose: null, result, remind_before: null })
const T = '2026-12-27'

describe('cases model', () => {
  it('open session is the earliest without a result', () => assert.equal(openSession({ sessions: [s('2027-02-01'), s('2026-12-01', 'تأجلت'), s('2027-01-05')] })?.id, '2027-01-05'))
  it('missed session without result comes first', () => assert.equal(bucketOf({ sessions: [s('2027-01-05'), s('2026-12-20')] }, T), 'result'))
  it('buckets', () => {
    assert.equal(bucketOf({ sessions: [s(T)] }, T), 'today')
    assert.equal(bucketOf({ sessions: [s('2026-12-28')] }, T), 'tomorrow')
    assert.equal(bucketOf({ sessions: [s('2027-01-03')] }, T), 'week')
    assert.equal(bucketOf({ sessions: [s('2027-01-04')] }, T), 'later')
    assert.equal(bucketOf({ sessions: [s('2026-12-20', 'تمت')] }, T), 'none')
  })
  it('appeal term counts from the day after notification, across year end', () => {
    assert.equal(deadlineFrom('2026-12-27', 15), '2027-01-11')
    assert.equal(deadlineFrom('2026-12-27', 30), '2027-01-26')
    assert.equal(daysBetween('2026-12-27', '2027-01-11'), 15)
  })
  it('pending appeal includes the last day only while decided', () => {
    assert.equal(pendingAppeal({ status: 'decided', appeal_deadline: T }, T), true)
    assert.equal(pendingAppeal({ status: 'decided', appeal_deadline: '2026-12-26' }, T), false)
    assert.equal(pendingAppeal({ status: 'closed', appeal_deadline: T }, T), false)
  })
  it('suspended is still open', () => assert.equal(isOpenCase({ status: 'suspended' }), true))
  it('money: sums payments and never goes below zero', () => {
    const pay = (amount: number) => ({ id: String(amount), amount, paid_on: T, note: null })
    assert.deepEqual(caseMoney({ claim_amount: 5_000_000, payments: [pay(1_000_000), pay(750_000)] }), { paid: 1_750_000, left: 3_250_000 })
    assert.deepEqual(caseMoney({ claim_amount: 500, payments: [pay(900)] }), { paid: 900, left: 0 })
    assert.deepEqual(caseMoney({ claim_amount: null, payments: [] }), { paid: 0, left: null })
  })
  it('labor case is titled by the employee', () => {
    assert.equal(caseTitle({ case_type: 'labor', opponent_name: 'علي حسن', subject: 'الضمان' }), 'علي حسن')
    assert.equal(caseTitle({ case_type: 'civil', opponent_name: 'علي حسن', subject: 'مطالبة' }), 'مطالبة')
  })
})
