import { createAdminClient } from '@/lib/supabase/server'
import { getCurrentUserProfile } from '@/lib/auth/require-permission'
import { sendPush } from '@/lib/push/server'
import { newAssignee, safeLink } from './model'

interface Payload { from: { id: string; name: string }; to: string[]; title: string; body?: string | null; url?: string | null; urgent?: boolean }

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
export async function sendNotice({ from, to, title, body, url, urgent = false }: Payload): Promise<number> {
  const admin = createAdminClient()
  const { data: people } = await admin.from('profiles').select('id').in('id', [...new Set(to)]).eq('active', true)
  const ids = (people || []).map(p => p.id as string).filter(id => id !== from.id)
  if (!ids.length) return 0
  const batch_id = crypto.randomUUID(), link = safeLink(url)
  const { data: rows, error } = await admin.from('notifications')
    .insert(ids.map(user_id => ({ user_id, sender_id: from.id, batch_id, urgent, title, description: body || null, type: 'direct', link_url: link, pushed_at: new Date().toISOString() })))
    .select('id, user_id')
  if (error || !rows) throw new Error(error?.message || 'notice insert failed')
  await Promise.all([
    wake(ids),
    // فشل الهاتف لا يُلغي الإشعار: يبقى ظاهراً داخل الموقع
    ...rows.map(async r => {
      const res = await sendPush([r.user_id], { title, body: body || '', url: link || '/me', tag: `${urgent ? 'urgent' : 'n'}-${r.id}` }).catch(() => ({ sent: 0 }))
      await admin.from('notifications').update({ devices: res.sent }).eq('id', r.id)
    }),
  ])
  return ids.length
}

/** تكليف زميل ⇒ يُبلَّغ وحده. لا يوقف الحفظ إن فشل الإرسال */
export async function notifyAssignee(p: { from: { id: string; name: string }; next?: string | null; prev?: string | null; what: string; body?: string | null; url: string }) {
  const to = newAssignee(p.next, p.prev, p.from.id)
  if (!to) return
  try {
    await sendNotice({ from: p.from, to: [to], title: `${p.from.name.split(' ')[0]} كلّفك: ${p.what}`, body: p.body, url: p.url })
  } catch (err) { console.error('notifyAssignee:', err) }
}

/** مسؤول معاملة (شركات، محدودة، هويات، ضريبة): يُبلَّغ باسم الشركة ورابط ملفها */
export async function notifyTxAssignee(txId: string, next?: string | null, prev?: string | null) {
  const me = await getCurrentUserProfile()
  if (!me || !newAssignee(next, prev, me.id)) return
  const { data: tx } = await createAdminClient().from('transactions').select('description, company_id, companies(name)').eq('id', txId).maybeSingle()
  const company = (tx?.companies as unknown as { name: string } | null)?.name
  await notifyAssignee({ from: me, next, prev, what: company ? `معاملة ${company}` : 'معاملة', body: tx?.description, url: tx?.company_id ? `/commercial/companies/${tx.company_id}` : '/commercial' })
}
