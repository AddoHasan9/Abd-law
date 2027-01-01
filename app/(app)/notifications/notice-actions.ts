'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { getCurrentUserProfile } from '@/lib/auth/require-permission'
import { MESSAGE_MAX, type NudgeInput, type NudgePerson, type SentNotice } from '@/lib/notices/model'
import { sendNotice } from '@/lib/notices/send'

type Result<T = undefined> = { success: true; data?: T } | { success: false; error: string }
const SIGNED_OUT = { success: false as const, error: 'يجب تسجيل الدخول' }
const firstName = (n: string) => n.trim().split(/\s+/)[0]

/** الزملاء الذين يمكن تنبيههم، ومن منهم فعّل إشعارات هاتفه */
export async function nudgePeopleAction(): Promise<NudgePerson[]> {
  const me = await getCurrentUserProfile()
  if (!me) return []
  const admin = createAdminClient()
  const [{ data: people }, { data: subs }] = await Promise.all([
    admin.from('profiles').select('id, name').eq('active', true).neq('id', me.id).order('name'),
    admin.from('push_subscriptions').select('user_id'),
  ])
  const phones = new Set((subs || []).map(s => s.user_id))
  return (people || []).map(p => ({ id: p.id, name: p.name, hasPhone: phones.has(p.id) }))
}

export async function sendNudgeAction(input: NudgeInput): Promise<Result<{ count: number }>> {
  const me = await getCurrentUserProfile()
  if (!me) return SIGNED_OUT
  const message = String(input.message || '').trim().slice(0, MESSAGE_MAX)
  const subject = String(input.subject || '').trim().slice(0, 160)
  const to = Array.isArray(input.to) ? input.to.filter(x => typeof x === 'string').slice(0, 50) : []
  if (!to.length) return { success: false, error: 'اختر الزميل' }
  if (!message) return { success: false, error: 'اكتب رسالتك' }
  try {
    const count = await sendNotice({
      from: me, to, urgent: input.urgent === true, url: input.url,
      title: `${input.urgent ? 'عاجل من' : 'من'} ${firstName(me.name)}${subject ? `: ${subject}` : ''}`, body: message,
    })
    return count ? { success: true, data: { count } } : { success: false, error: 'الزميل المختار غير فعّال' }
  } catch (err) {
    console.error('sendNudgeAction:', err)
    return { success: false, error: 'تعذر إرسال التنبيه. حاول مرة أخرى' }
  }
}

/** «استلمت» أو «خلّصتها» — للمستلم نفسه فقط. عند الإنجاز يُبلَّغ المرسل */
export async function answerNoticeAction(id: string, answer: 'ack' | 'done'): Promise<Result> {
  const me = await getCurrentUserProfile()
  if (!me) return SIGNED_OUT
  const admin = createAdminClient()
  const { data: n } = await admin.from('notifications').select('id, title, description, link_url, sender_id, acked_at, done_at').eq('id', id).eq('user_id', me.id).maybeSingle()
  if (!n) return { success: false, error: 'الإشعار غير موجود' }
  const now = new Date().toISOString()
  const [{ error }] = await Promise.all([
    admin.from('notifications').update({ acked_at: n.acked_at || now, ...(answer === 'done' ? { done_at: n.done_at || now } : {}) }).eq('id', id),
    admin.from('notification_reads').upsert({ notification_id: id, user_id: me.id }),
  ])
  if (error) return { success: false, error: 'تعذر الحفظ. حاول مرة أخرى' }
  if (answer === 'done' && !n.done_at && n.sender_id) {
    await sendNotice({ from: me, to: [n.sender_id], title: `${firstName(me.name)} خلّصها ✓`, body: n.description || n.title, url: n.link_url }).catch(err => console.error('done notice:', err))
  }
  return { success: true }
}

/** ما أرسلته أنا، وحالة كل مستلم */
export async function sentNoticesAction(): Promise<SentNotice[]> {
  const me = await getCurrentUserProfile()
  if (!me) return []
  const { data, error } = await createAdminClient().from('notifications')
    .select('id, batch_id, title, description, link_url, created_at, urgent, devices, acked_at, done_at, user_id, recipient:profiles!notifications_user_id_fkey(name), notification_reads(user_id)')
    .eq('sender_id', me.id).order('created_at', { ascending: false }).limit(40)
  if (error) { console.error('sentNoticesAction:', error.message); return [] }
  const out = new Map<string, SentNotice>()
  for (const r of data as unknown as (Omit<SentNotice, 'to' | 'batch'> & { id: string; batch_id: string | null; user_id: string; devices: number | null; acked_at: string | null; done_at: string | null; recipient: { name: string } | null; notification_reads: { user_id: string }[] })[]) {
    const key = r.batch_id || r.id
    const g = out.get(key) || { batch: key, title: r.title, description: r.description, link_url: r.link_url, created_at: r.created_at, urgent: r.urgent, to: [] }
    g.to.push({ id: r.user_id, name: r.recipient?.name || '—', devices: r.devices || 0, read: r.notification_reads.some(x => x.user_id === r.user_id), acked_at: r.acked_at, done_at: r.done_at })
    out.set(key, g)
  }
  return [...out.values()]
}
