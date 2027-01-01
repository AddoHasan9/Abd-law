'use server'

import { requirePermission } from '@/lib/auth/require-permission'
import { dbWrite, rethrowDbError } from '@/lib/data/db-guard'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import type { NotificationItem, NotificationType } from '@/types/database'
import { getCurrentUserProfile } from '@/lib/auth/require-permission'

/** آخر إشعارات الموظف (العامة والخاصة به) مع حالة قراءته هو */
/** الإشعارات القديمة محفوظة برموز تعبيرية؛ تُزال عند العرض فقط */
const plain = (t: string) => t.replace(/[\p{Extended_Pictographic}\u2713\u2714\uFE0F]+ ?/gu, '').trim()

async function visibleNotifications(userId: string): Promise<NotificationItem[]> {
  const list = () => createAdminClient()
    .from('notifications')
    .select('*, notification_reads(user_id), sender:profiles!notifications_sender_id_fkey(name)')
    .eq('notification_reads.user_id', userId)
    .order('created_at', { ascending: false })
  // ما ينتظر «استلمت» يُجلب دائماً، ولو صار أقدم من آخر 40
  const [recent, waiting] = await Promise.all([
    list().or(`user_id.is.null,user_id.eq.${userId}`).limit(40),
    list().eq('user_id', userId).not('sender_id', 'is', null).or('urgent.eq.true,record.not.is.null').is('acked_at', null).limit(20),
  ])
  const error = recent.error || waiting.error
  if (error) throw new Error(error.message)
  const seen = new Set<string>()
  return [...(waiting.data || []), ...(recent.data || [])]
    .filter(n => !seen.has(n.id) && seen.add(n.id))
    .map(({ notification_reads, sender, ...n }) => ({ ...n, title: plain(n.title), description: n.description && plain(n.description), sender_name: sender?.name || null, is_read: notification_reads.length > 0 }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

const markRead = (userId: string, ids: string[]) =>
  dbWrite(createAdminClient().from('notification_reads').upsert(ids.map(id => ({ notification_id: id, user_id: userId }))), 'notification_reads')

export async function getNotificationsAction(): Promise<{ success: boolean; data: NotificationItem[]; unreadCount: number }> {
  const failed = { success: false, data: [], unreadCount: 0 }
  if (await requirePermission('notifications', 'view')) return failed
  const profile = await getCurrentUserProfile()
  if (!profile) return failed

  try {
    const data = await visibleNotifications(profile.id)
    return { success: true, data, unreadCount: data.filter(n => !n.is_read).length }
  } catch (err) {
    console.error('getNotificationsAction error:', err)
    return failed
  }
}

export async function createNotificationAction(payload: {
  title: string
  description?: string
  type: NotificationType
  related_company_id?: string
  link_url?: string
}) {
  // عملية خادم قابلة للاستدعاء من المتصفح: لحساب فعّال فقط، والروابط داخلية فقط (منع روابط الاحتيال)
  if (!(await getCurrentUserProfile())) return { success: false as const, error: 'الحساب غير مخول' }
  if (payload.link_url && !/^\/(?!\/)/.test(payload.link_url)) payload = { ...payload, link_url: undefined }
  const profile = await getCurrentUserProfile()
  if (!profile) {
    return { success: false, error: 'يجب تسجيل الدخول لإرسال إشعار' }
  }

  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('notifications')
      .insert({
        title: payload.title,
        description: payload.description || null,
        type: payload.type || 'general',
        related_company_id: payload.related_company_id || null,
        link_url: payload.link_url || (payload.related_company_id ? `/commercial/companies` : null),
      })
      .select()
      .single()

    if (error) {
      console.error('createNotificationAction insert error:', error.message)
      return { success: false, error: 'تعذر إتمام العملية، حاول مرة أخرى' }
    }

    try {
      revalidatePath('/commercial')
      revalidatePath('/dashboard')
    } catch (dbErr) {
    rethrowDbError(dbErr)}
    return { success: true, data }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل إرسال الإشعار'
    console.error('createNotificationAction error:', err)
    return { success: false, error: message }
  }
}

export async function markNotificationReadAction(id: string) {
  const denied = await requirePermission('notifications', 'dismiss')
  if (denied) return denied
  const profile = await getCurrentUserProfile()
  if (!profile) return { success: false, error: 'يجب تسجيل الدخول لتحديث الإشعار' }

  try {
    await markRead(profile.id, [id])
    return { success: true }
  } catch (err) {
    console.error('markNotificationReadAction error:', err)
    return { success: false, error: 'تعذر تحديث الإشعار، حاول مرة أخرى' }
  }
}

/** يعلّم إشعارات هذا الموظف وحده كمقروءة، ولا يمس حالة زملائه */
export async function markAllNotificationsReadAction() {
  const denied = await requirePermission('notifications', 'dismiss')
  if (denied) return denied
  const profile = await getCurrentUserProfile()
  if (!profile) return { success: false, error: 'يجب تسجيل الدخول لتحديث الإشعارات' }

  try {
    const unread = (await visibleNotifications(profile.id)).filter(n => !n.is_read).map(n => n.id)
    if (unread.length) await markRead(profile.id, unread)
    return { success: true }
  } catch (err) {
    console.error('markAllNotificationsReadAction error:', err)
    return { success: false, error: 'تعذر تحديث الإشعارات، حاول مرة أخرى' }
  }
}
