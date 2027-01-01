/** القائمة العائمة تبقى كاملة داخل الشاشة مع التكبير العام (كانت تخرج 54 بكسل يساراً في «المستخدمون») */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { placeMenu } from '../lib/anchor'

const screen = { left: 0, top: 0, width: 1440, height: 800 }, menu = { width: 220, height: 260 }
const inside = (p: { top: number; left: number }, scale: number) =>
  p.left >= 0 && p.top >= 0 && (p.left + menu.width) * scale <= screen.width && (p.top + menu.height) * scale <= screen.height

describe('placeMenu', () => {
  for (const scale of [1, 1.05, 1.25]) it(`stays on screen at every edge, scale ${scale}`, () => {
    for (const x of [0, 68, 700, 1406]) for (const y of [0, 390, 766]) {
      assert.ok(inside(placeMenu({ left: x, right: x + 34, top: y, bottom: y + 34 }, screen, scale, menu), scale), `${x},${y}`)
    }
  })
  it('opens under the button, or above it when there is no room', () => {
    assert.ok(placeMenu({ left: 700, right: 734, top: 100, bottom: 134 }, screen, 1, menu).top > 134)
    assert.ok(placeMenu({ left: 700, right: 734, top: 700, bottom: 734 }, screen, 1, menu).top + menu.height < 700)
  })
})

describe('phone keyboard', () => {
  it('the scroll lock never fights Safari while a field is focused (endless up/down loop)', async () => {
    const { readFileSync } = await import('node:fs')
    const lock = readFileSync('components/ui/KeyboardViewport.tsx', 'utf8')
    assert.match(lock, /if \(\(touch\.matches && isTyping\(\)\)[^\n]*return/)
    assert.doesNotMatch(readFileSync('components/nav/AppShell.tsx', 'utf8'), /scrollTo\(/)
  })
})
