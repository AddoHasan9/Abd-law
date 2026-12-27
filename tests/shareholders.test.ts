import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addRow, firstShareholder, removeRow, totals, updateRow, withCapital } from '../lib/shareholders'

const two = () => addRow(updateRow(withCapital([firstShareholder()], '100,000,000'), '100,000,000', '1', 'share_percentage', '60'), '100,000,000', '2')

describe('shareholders', () => {
  it('a single partner takes the whole capital', () => assert.deepEqual(withCapital([firstShareholder()], '50000000')[0], { ...firstShareholder(), share_amount: '50,000,000' }))
  it('a new partner gets what is left', () => {
    const rows = two()
    assert.equal(rows[0].share_amount, '60,000,000')
    assert.equal(rows[1].share_percentage, '40')
    assert.equal(rows[1].share_amount, '40,000,000')
    assert.equal(totals(rows, '100,000,000').matched, true)
  })
  it('amount and percentage follow each other', () => {
    assert.equal(updateRow(two(), '100,000,000', '2', 'share_amount', '25000000')[1].share_percentage, '25')
    assert.equal(updateRow(two(), '100,000,000', '2', 'share_percentage', '0')[1].share_amount, '0')
  })
  it('changing the capital keeps the percentages', () => assert.deepEqual(withCapital(two(), '200,000,000').map(r => r.share_amount), ['120,000,000', '80,000,000']))
  it('removing down to one partner returns the whole capital', () => {
    const left = removeRow(two(), '100,000,000', '1')
    assert.deepEqual([left.length, left[0].share_percentage, left[0].share_amount], [1, '100', '100,000,000'])
    assert.equal(removeRow(left, '100,000,000', '2').length, 1)
  })
  it('flags an over-allocation', () => assert.equal(totals(updateRow(two(), '100,000,000', '2', 'share_percentage', '50'), '100,000,000').over, true))
})
