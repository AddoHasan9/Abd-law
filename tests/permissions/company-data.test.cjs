const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PGlite } = require('@electric-sql/pglite')
const { load, root } = require('./load.cjs')
const { fakeDb } = require('./fake-db.cjs')

const CO = '10000000-0000-4000-8000-000000000001'
const TX = '20000000-0000-4000-8000-000000000001'
const guard = load('lib/data/db-guard.ts')
const date = load('lib/date.ts')
const timeline = { logTimelineEvent: async () => {} }
const managers = load('lib/data/company-managers.ts', { '@/lib/data/db-guard': guard, '@/lib/data/timeline': timeline })
const shareholders = load('lib/data/company-shareholders.ts', { '@/lib/data/db-guard': guard })
const manager = (id, name, active = true) => ({ id, company_id: CO, name, active })
const activeNames = db => db.tables.company_managers.filter(m => m.active).map(m => m.name)

/** من بُلّغ بالتكليف: [{kind, id}، المسؤول الجديد، السابق] */
const notified = []
/** يحمّل ملف الإجراءات بصلاحيات محددة مثل ['transactions.edit'] */
function actions(file, db, granted) {
  const requirePermission = async (category, action) => granted.includes(`${category}.${action}`) ? null : { success: false, error: 'denied' }
  const access = load('lib/auth/record-access.ts', {
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/auth/session': { getAuthenticatedProfile: async () => ({ id: 'me', role: 'staff' }) },
    '@/lib/auth/require-permission': { requirePermission },
  })
  return load(file, {
    '@/lib/auth/record-access': access, '@/lib/date': date, '@/lib/notices/send': { notifyAssignee: async (...a) => { notified.push(a) } },
    '@/lib/auth/require-permission': { requirePermission, getCurrentUserProfile: async () => ({ id: 'me', name: 'Me' }) },
    '@/lib/supabase/server': { createAdminClient: () => db, createClient: async () => db },
    '@/lib/data/db-guard': guard, '@/lib/data/timeline': timeline, '@/lib/data/company-managers': managers,
    '@/lib/data/company-name': { findCompanyByName: async () => null }, 'next/cache': { revalidatePath: () => {} },
  })
}
const seed = (fail, mgrs = [manager('m1', 'علي')]) => fakeDb({
  companies: [{ id: CO, name: 'الفرات' }], company_managers: mgrs, transactions: [{ id: TX, company_id: CO, fee: 1 }],
}, fail)
const TX_ACTIONS = 'app/(app)/commercial/actions.ts'
const LLC_ACTIONS = 'app/(app)/commercial/llc/actions.ts'

test('replacing a manager leaves exactly one active and keeps the old one as history', async () => {
  const db = seed({}, [manager('m1', 'علي'), manager('m2', 'علي')])
  await managers.setActiveManager(db, CO, ' حسن ')
  assert.deepEqual(activeNames(db), ['حسن'])
  assert.equal(db.tables.company_managers.length, 3)
})
test('saving the same manager adds nothing and clears old duplicates', async () => {
  const db = seed({}, [manager('m1', 'علي'), manager('m2', 'علي')])
  await managers.setActiveManager(db, CO, 'علي')
  assert.deepEqual(activeNames(db), ['علي'])
  assert.equal(db.tables.company_managers.length, 2)
})
test('a failed manager insert keeps the current manager active and throws', async () => {
  const db = seed({ 'company_managers.insert': 'down' })
  await assert.rejects(managers.setActiveManager(db, CO, 'حسن'), guard.DbWriteError)
  assert.deepEqual(activeNames(db), ['علي'])
})

for (const [label, file, fn, args] of [
  ['transaction', TX_ACTIONS, 'updateTransactionDetailsAction', p => [TX, p]],
  ['LLC transaction', LLC_ACTIONS, 'updateLLCTransactionAction', p => [{ id: TX, ...p }]],
]) {
  test(`${label} edit: repeated saves do not duplicate the manager`, async () => {
    const db = seed()
    const api = actions(file, db, ['transactions.edit', 'companies.edit'])
    for (const manager_name of ['علي', 'حسن', 'حسن']) assert.equal((await api[fn](...args({ company_id: CO, manager_name, fee: 5 }))).success, true)
    assert.deepEqual(activeNames(db), ['حسن'])
    assert.equal(db.tables.company_managers.length, 2)
  })
  test(`${label} edit: reports the new and the previous lawyer, and nobody when denied`, async () => {
    const db = seed()
    db.tables.transactions[0].lawyer_id = 'old'
    notified.length = 0
    assert.equal((await actions(file, db, [])[fn](...args({ lawyer_id: 'abbas' }))).success, false)
    assert.deepEqual(notified, [])
    assert.equal((await actions(file, db, ['transactions.edit'])[fn](...args({ lawyer_id: 'abbas' }))).success, true)
    assert.deepEqual(notified.map(([ref, ...who]) => [ref.id, ...who]), [[TX, 'abbas', 'old']])
  })
  test(`${label} edit: changing the manager needs companies.edit and writes nothing when denied`, async () => {
    const db = seed()
    const res = await actions(file, db, ['transactions.edit'])[fn](...args({ company_id: CO, manager_name: 'حسن', fee: 5 }))
    assert.equal(res.success, false)
    assert.deepEqual(db.writes, [])
  })
  test(`${label} edit: unchanged company data still saves without companies.edit, even with old duplicates`, async () => {
    const db = seed({}, [manager('m1', 'علي'), manager('m2', 'علي')])
    const res = await actions(file, db, ['transactions.edit'])[fn](...args({ company_id: CO, company_name: 'الفرات', manager_name: 'علي', fee: 5 }))
    assert.equal(res.success, true)
    assert.deepEqual(db.writes, ['transactions.update'])
  })
}
test('renaming a company from a transaction needs companies.edit', async () => {
  const db = seed()
  const res = await actions(TX_ACTIONS, db, ['transactions.edit']).updateTransactionDetailsAction(TX, { company_id: CO, company_name: 'اسم آخر' })
  assert.equal(res.success, false)
  assert.equal(db.tables.companies[0].name, 'الفرات')
})
for (const failing of ['companies.update', 'company_managers.insert', 'transactions.insert']) {
  test(`transaction edit never reports success when ${failing} fails`, async () => {
    const db = seed({ [failing]: 'down' })
    const res = await actions(TX_ACTIONS, db, ['transactions.edit', 'companies.edit'])
      .updateTransactionDetailsAction('30000000-0000-4000-8000-000000000001', { company_id: CO, company_name: 'جديد', manager_name: 'حسن' })
    assert.equal(res.success, false)
    assert.equal(db.tables.transactions.length, 1)
  })
}

const holder = (id, name, company_id = CO) => ({ id, company_id, name, share_amount: 10, share_percentage: 50, notes: null })
test('shareholders: edits, additions and removals are saved, and foreign ids are never reused', async () => {
  const db = fakeDb({ company_shareholders: [holder('a', 'علي'), holder('b', 'حسن'), holder('x', 'غريب', 'other')] })
  await shareholders.saveShareholders(db, CO, [{ id: 'a', name: 'علي محمد', share_amount: 10 }, { id: '1', name: 'سارة' }, { id: 'x', name: 'زيد' }])
  const mine = db.tables.company_shareholders.filter(r => r.company_id === CO)
  assert.deepEqual(mine.map(r => r.name).sort(), ['زيد', 'سارة', 'علي محمد'].sort())
  assert.equal(mine.find(r => r.name === 'علي محمد').id, 'a')
  assert.equal(db.tables.company_shareholders.find(r => r.id === 'x').name, 'غريب')
})
test('shareholders: a failed save keeps every existing shareholder', async () => {
  const db = fakeDb({ company_shareholders: [holder('a', 'علي'), holder('b', 'حسن')] }, { 'company_shareholders.upsert': 'down' })
  await assert.rejects(shareholders.saveShareholders(db, CO, [{ name: 'سارة' }]), guard.DbWriteError)
  assert.deepEqual(db.tables.company_shareholders.map(r => r.name), ['علي', 'حسن'])
})

test('notification reads migration: per-user state, old reads preserved, no direct client access', async () => {
  const db = new PGlite()
  const [u1, u2] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222']
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table profiles(id uuid primary key);
      create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid, title text, is_read boolean not null default false);
      insert into profiles values ('${u1}'),('${u2}');
      insert into notifications(user_id,title,is_read) values (null,'all-read',true),(null,'all-unread',false),('${u1}','own-read',true);`)
    await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations/20261228054732_notification_reads.sql'), 'utf8'))
    const titles = async u => (await db.query(`select n.title from notification_reads r join notifications n on n.id=r.notification_id where r.user_id='${u}' order by 1`)).rows.map(r => r.title)
    assert.deepEqual(await titles(u1), ['all-read', 'own-read'])
    assert.deepEqual(await titles(u2), ['all-read'])
    await db.exec(`insert into notification_reads(notification_id,user_id) select id,'${u1}' from notifications where title='all-unread'`)
    assert.deepEqual(await titles(u2), ['all-read'])
    await db.exec('set role authenticated')
    await assert.rejects(db.query('select * from notification_reads'), /permission denied/)
  } finally { await db.close() }
})
test('mark-all writes only the caller\'s own read rows', async () => {
  const upserts = []
  const q = { select: () => q, or: f => { q.filter ??= f; return q }, eq: () => q, order: () => q, is: () => q, not: () => q, limit: async () => ({ data: [{ id: 'n1', title: 'أ', created_at: '2', notification_reads: [] }, { id: 'n2', title: 'ب', created_at: '1', notification_reads: [{ user_id: 'me' }] }], error: null }) }
  const api = load('app/(app)/notifications/actions.ts', {
    '@/lib/auth/require-permission': { requirePermission: async () => null, getCurrentUserProfile: async () => ({ id: 'me' }) },
    '@/lib/data/db-guard': guard, '@/lib/text': load('lib/text.ts'), 'next/cache': { revalidatePath: () => {} },
    '@/lib/supabase/server': { createAdminClient: () => ({ from: t => t === 'notifications' ? q : { upsert: async rows => { upserts.push(...rows); return { error: null } } } }) },
  })
  assert.equal((await api.markAllNotificationsReadAction()).success, true)
  assert.deepEqual(upserts, [{ notification_id: 'n1', user_id: 'me' }])
  assert.equal(q.filter, 'user_id.is.null,user_id.eq.me')
  assert.equal((await api.getNotificationsAction()).unreadCount, 1)
})

test('changing a transaction status is limited to rows the user can see', async () => {
  const db = seed()
  const audit = []
  const run = async (db, row) => {
    const requirePermission = async () => null
    const mod = load('app/(app)/commercial/workflow-actions.ts', {
      '@/lib/date': date, 'next/cache': { revalidatePath: () => {} }, '@/lib/data/timeline': { logTimelineEvent: async e => { audit.push(e.company_id) } },
      '@/lib/supabase/server': { createAdminClient: () => db }, '@/lib/workflow-status': { getWorkflowStatusConfig: s => ({ label: s }) },
      '@/lib/auth/require-permission': { requirePermission, getCurrentUserProfile: async () => ({ id: 'me', name: 'Me' }) },
      '@/lib/data/audit': { logUserAuditAction: async () => {} }, '@/lib/auth/record-access': { requireRecordAccess: async () => row },
    })
    return mod.updateWorkflowStatusAction({ entityId: TX, entityType: 'transaction', fromStatus: 'new', toStatus: 'progress' })
  }
  assert.equal((await run(db, { success: false, error: 'x' })).success, false)
  assert.equal(db.tables.transactions[0].status, undefined)
  assert.equal((await run(db, null)).success, true)
  assert.equal(db.tables.transactions[0].status, 'progress')
  assert.deepEqual(audit, [CO], 'timeline uses the company stored on the transaction')
})
