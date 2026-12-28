const { test } = require('node:test')
const assert = require('node:assert/strict')
const { load } = require('./load.cjs')

const date = load('lib/date.ts')
const constants = load('lib/constants.ts', { '@/lib/date': date, '@/lib/workflow-status': load('lib/workflow-status.ts') })
const { calculateFSState } = load('lib/financial-statements/calc.ts', { '@/lib/date': date, '@/lib/constants': constants })

test('«today» is the Baghdad day, also between midnight and 3am', () => {
  assert.equal(date.baghdadDay(new Date('2026-12-31T20:59:00Z')), '2026-12-31')
  assert.equal(date.baghdadDay(new Date('2026-12-31T21:00:00Z')), '2027-01-01')
})

test('financial statement deadlines count whole days on both sides of the deadline', () => {
  const at = day => calculateFSState({ company_id: 'c', year: 2025 }, day)
  assert.deepEqual([at('2026-10-06').daysLeft, at('2026-10-07').daysLeft, at('2026-10-07').penaltyAmount], [1, 0, 0])
  assert.deepEqual([at('2026-10-08').daysLate, at('2026-10-08').penaltyAmount], [1, 50000])
  assert.deepEqual([at('2026-07-31').taxDaysLate, at('2026-08-01').taxDaysLate], [0, 1])
})
