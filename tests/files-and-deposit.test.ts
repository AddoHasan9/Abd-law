import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { sniffMime } from '../lib/files'
import { penaltyState } from '../lib/constants'
import { MATERIAL_ICONS } from '../lib/icon-names'

const bytes = (...x: (number | string)[]) => Uint8Array.from(x.flatMap(v => (typeof v === 'number' ? [v] : [...v].map(c => c.charCodeAt(0)))))

describe('uploaded files are recognised by content', () => {
  it('accepts the four types', () => {
    assert.equal(sniffMime(bytes('%PDF-1.7')), 'application/pdf')
    assert.equal(sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0)), 'image/jpeg')
    assert.equal(sniffMime(bytes(0x89, 'PNG\r\n', 0x1a, '\n')), 'image/png')
    assert.equal(sniffMime(bytes('RIFF', 0, 0, 0, 0, 'WEBP')), 'image/webp')
  })
  it('rejects anything else', () => { for (const b of [bytes('<svg>'), bytes('MZ'), bytes('RIFF', 0, 0, 0, 0, 'WAVE'), bytes()]) assert.equal(sniffMime(b), null) })
})

describe('deposit deadline (confirmed by the office)', () => {
  const span = (n: number) => { const p = penaltyState({ cert_date: '2026-01-01', shareholder_count: n, kind: n > 1 ? 'محدودة' : 'فردية' }, false)!; const [y, m, d] = p.due.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 0, 1)) / 864e5) }
  it('55 days for partners, 37 for a single owner', () => { assert.equal(span(2), 55); assert.equal(span(1), 37) })
})

describe('icon font subset', () => {
  it('names are unique and sorted, as Google Fonts requires', () => assert.deepEqual([...MATERIAL_ICONS], [...new Set(MATERIAL_ICONS)].sort()))
})
