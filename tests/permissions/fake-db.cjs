const { randomUUID } = require('node:crypto')
/** قاعدة بيانات في الذاكرة بواجهة supabase-js المستخدمة في الإجراءات. fail: { 'table.operation': message } */
function fakeDb(tables, fail = {}) {
  const writes = []
  const from = table => {
    const rows = (tables[table] ??= [])
    const filters = []
    let op = 'select', body, single = false, max = Infinity
    const run = () => {
      const message = fail[`${table}.${op}`]
      if (message) return { data: null, error: typeof message === 'string' ? { message } : message }
      const hit = rows.filter(r => filters.every(f => f(r)))
      if (op !== 'select') writes.push(`${table}.${op}`)
      if (op === 'insert' || op === 'upsert') {
        for (const input of [body].flat()) {
          const existing = op === 'upsert' && input.id && rows.find(r => r.id === input.id)
          if (existing) Object.assign(existing, input)
          else rows.push({ id: randomUUID(), created_at: new Date().toISOString(), ...input })
        }
      }
      if (op === 'update') hit.forEach(r => Object.assign(r, body))
      if (op === 'delete') tables[table] = rows.filter(r => !hit.includes(r))
      const data = structuredClone(hit.slice(0, max))
      return { data: single ? data[0] ?? null : data, error: null }
    }
    const q = {
      select: () => q, order: () => q, limit: n => { max = n; return q },
      insert: v => { op = 'insert'; body = v; return q }, upsert: v => { op = 'upsert'; body = v; return q },
      update: v => { op = 'update'; body = v; return q }, delete: () => { op = 'delete'; return q },
      eq: (k, v) => { if (!k.includes('.')) filters.push(r => r[k] === v); return q },
      in: (k, v) => { filters.push(r => v.includes(r[k])); return q },
      single: () => { single = true; return q }, maybeSingle: () => { single = true; return q },
      then: (ok, bad) => Promise.resolve().then(run).then(ok, bad),
    }
    return q
  }
  return { from, tables, writes }
}
module.exports = { fakeDb }
