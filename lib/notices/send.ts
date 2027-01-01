import { createAdminClient } from '@/lib/supabase/server'
import { getCurrentUserProfile } from '@/lib/auth/require-permission'
import { sendPush } from '@/lib/push/server'
import { describeRecord } from './records'
import { firstName, newAssignee, pushText, safeLink, type NoticeRecord, type RecordRef } from './model'

type Person = { id: string; name: string }
interface Payload { from: Person; to: string[]; title: string; body?: string | null; url?: string | null; urgent?: boolean; record?: NoticeRecord | null; type?: 'direct' | 'reply' }

/** إشارة فارغة للصفحات المفتوحة عند المستلم حتى تجلب إشعاراته فوراً. بلا محتوى، وبلا أي استعلام على القاعدة */
async function wake(ids: string[]) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return
  await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: 'POST',
    // المفاتيح الجديدة (sb_secret_) ليست JWT، فلا تُرسل كـ Bearer
    headers: { 'content-type': 'application/json', apikey: key, ...(key.startsWith('ey') ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ messages: ids.map(id => ({ topic: `inbox-${id}`, event: 'new', payload: {} })) }),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {})
}

/** صف لكل مستلم (حتى تُعرف حالة كل واحد)، ثم هاتفه وصفحته المفتوحة فوراً. يرجع عدد المستلمين */
export async function sendNotice({ from, to, title, body, url, urgent = false, record = null, type = 'direct' }: Payload): Promise<number> {
  const admin = createAdminClient()
  const { data: people } = await admin.from('profiles').select('id').in('id', [...new Set(to)]).eq('active', true)
  const ids = (people || []).map(p => p.id as string).filter(id => id !== from.id)
  if (!ids.length) return 0
  const batch_id = crypto.randomUUID(), link = safeLink(record?.url || url), text = record ? pushText(record) : body || ''
  const { data: rows, error } = await admin.from('notifications')
    .insert(ids.map(user_id => ({ user_id, sender_id: from.id, batch_id, urgent, title, description: text || null, type, link_url: link, record, pushed_at: new Date().toISOString() })))
    .select('id, user_id')
  if (error || !rows) throw new Error(error?.message || 'notice insert failed')
  await Promise.all([
    wake(ids),
    // فشل الهاتف لا يُلغي الإشعار: يبقى ظاهراً داخل الموقع
    ...rows.map(async r => {
      const res = await sendPush([r.user_id], { title, body: text, url: link || '/me', tag: `${urgent ? 'urgent' : 'n'}-${r.id}` }).catch(() => ({ sent: 0 }))
      await admin.from('notifications').update({ devices: res.sent }).eq('id', r.id)
    }),
  ])
  return ids.length
}

const JUST_NOW_MS = 60_000

/**
 * تنبيه عن معاملة. من وصله تكليف بنفس المعاملة قبل لحظات (الحفظ نفسه) لا يصله إشعار ثانٍ:
 * تُضاف الملاحظة وصفة العاجل إلى الأول.
 */
export async function sendRecordNotice({ from, to, ref, note, urgent = false }: { from: Person; to: string[]; ref: RecordRef; note?: string | null; urgent?: boolean }): Promise<number> {
  const card = await describeRecord(ref)
  if (!card) return 0
  const admin = createAdminClient()
  const { data: recent } = await admin.from('notifications').select('id, user_id, record').eq('sender_id', from.id).in('user_id', to)
    .eq('record->>id', card.id).eq('record->>assigned', 'true').is('acked_at', null).gte('created_at', new Date(Date.now() - JUST_NOW_MS).toISOString())
  const already = recent || []
  if (already.length && (note || urgent)) {
    await Promise.all(already.map(n => { const record = { ...(n.record as NoticeRecord), note: note || null }; return admin.from('notifications').update({ record, urgent, description: pushText(record) }).eq('id', n.id) }))
    await wake(already.map(n => n.user_id as string))
  }
  const rest = to.filter(id => !already.some(n => n.user_id === id))
  const sent = rest.length ? await sendNotice({ from, to: rest, urgent, title: `${firstName(from.name)} ينبّهك: ${card.name}`, record: { ...card, note: note || null } }) : 0
  return sent + already.length
}

/** تغيّر المسؤول عن دعوى أو مهمة أو معاملة ⇒ يُبلَّغ وحده. لا يوقف الحفظ إن فشل الإرسال */
export async function notifyAssignee(ref: RecordRef, next?: string | null, prev?: string | null) {
  try {
    const me = await getCurrentUserProfile()
    const to = me && newAssignee(next, prev, me.id)
    const card = to && await describeRecord(ref)
    if (!me || !to || !card) return
    await sendNotice({ from: me, to: [to], title: `${firstName(me.name)} كلّفك: ${card.name}`, record: { ...card, assigned: true } })
  } catch (err) { console.error('notifyAssignee:', err) }
}
