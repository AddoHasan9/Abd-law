import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { needsAck, newAssignee, recipientState, safeLink } from '../lib/notices/model'

const src = (f: string) => readFileSync(f, 'utf8')

describe('notices', () => {
  it('tells only a new assignee, never the person who assigned', () => {
    assert.equal(newAssignee('abbas', null, 'me'), 'abbas')
    assert.equal(newAssignee('abbas', 'marwa', 'me'), 'abbas')
    assert.equal(newAssignee('abbas', 'abbas', 'me'), null)
    assert.equal(newAssignee('me', 'abbas', 'me'), null)
    assert.equal(newAssignee(undefined, 'abbas', 'me'), null)
  })
  it('accepts internal links only', () => {
    assert.equal(safeLink('/cases?c=1'), '/cases?c=1')
    for (const bad of ['https://x.com', '//x.com', '/\\x.com', 'javascript:alert(1)', '', null]) assert.equal(safeLink(bad), null)
  })
  it('keeps an urgent notice until it is acknowledged', () => {
    assert.equal(needsAck({ urgent: true, acked_at: null, sender_id: 'a' }), true)
    assert.equal(needsAck({ urgent: true, acked_at: '2027-01-01', sender_id: 'a' }), false)
    assert.equal(needsAck({ urgent: false, acked_at: null, sender_id: 'a' }), false)
  })
  it('shows the sender the furthest step each recipient reached', () => {
    const r = { id: '1', name: 'x', devices: 0, read: false, acked_at: null, done_at: null }
    assert.equal(recipientState(r).label, 'بانتظار فتح الموقع')
    assert.equal(recipientState({ ...r, devices: 2 }).label, 'وصلت هاتفه')
    assert.equal(recipientState({ ...r, read: true }).label, 'قرأها')
    assert.equal(recipientState({ ...r, read: true, acked_at: 'x' }).label, 'استلمها')
    assert.equal(recipientState({ ...r, acked_at: 'x', done_at: 'x' }).label, 'خلّصها')
  })
})

describe('private tasks and reminders', () => {
  // الخادم يقرأ بمفتاح الخدمة (يتجاوز RLS): كل قراءة أو تعديل بمعرّف من المتصفح يجب أن يمر بفلتر الخصوصية
  it('every id lookup in the task and reminder actions is filtered by owner', () => {
    for (const f of ['app/(app)/tasks/actions.ts', 'app/(app)/reminders/actions.ts']) {
      const table = f.includes('tasks') ? 'tasks' : 'reminders'
      const calls = src(f).split(`from('${table}')`).slice(1).map(x => x.split(/\n\s*\n|;|\n {2,6}(?:const|if|return)/)[0]).filter(x => !/\.insert\(/.test(x) && !/^\.?select\('owner_id'\)/.test(x))
      for (const c of calls) {
        if (/\.update\(row\)|\.delete\(\)\.eq\('id', id\)/.test(c)) continue // سبقهما فحص مفلتر في الدالة نفسها
        assert.match(c, /\.or\(mine\(/, `${f}: ${c.slice(0, 120)}`)
      }
    }
  })
})
