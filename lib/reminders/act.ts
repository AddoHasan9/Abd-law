import { createAdminClient } from '@/lib/supabase/server'

/** تذكيرات الموافقات تُدار من خطواتها، لا من قائمة التذكيرات */
export const CLEARANCE_LOCKED = 'هذا التذكير يتوقف تلقائياً عند تسجيل الخطوة في «موافقات الداخلية»'

export async function isClearanceReminder(id: string): Promise<boolean> {
  const { data } = await createAdminClient().from('reminders').select('clearance_id').eq('id', id).maybeSingle()
  return Boolean(data?.clearance_id)
}

export type ReminderAct = 'stop' | 'done'

/**
 * إيقاف تكرار تذكير أو إنجازه — لصاحبه أو للمحامي المسؤول أو للمدير.
 * stop: يتوقف التنبيه والتكرار ويبقى التذكير ظاهراً · done: يُعلَّم منجزاً.
 */
export async function applyReminderAct(
  profile: { id: string; role?: string | null },
  id: string,
  act: ReminderAct
): Promise<{ success: boolean; error?: string }> {
  if (!id || !['stop', 'done'].includes(act)) return { success: false, error: 'طلب غير صالح' }
  const admin = createAdminClient()
  const { data: r } = await admin.from('reminders').select('id, owner_id, assignee_id, task_id, clearance_id, is_private').eq('id', id).maybeSingle()
  if (!r) return { success: false, error: 'التذكير غير موجود' }
  if (r.is_private && r.owner_id !== profile.id) return { success: false, error: 'التذكير غير موجود' }
  const isAdmin = ['super_admin', 'admin'].includes(String(profile.role || ''))
  if (!isAdmin && profile.id !== r.owner_id && profile.id !== r.assignee_id) return { success: false, error: 'ليس لديك صلاحية على هذا التذكير' }
  // تذكير الموافقة يتكرر حتى تُسجَّل الخطوة نفسها: «تم» على الإشعار لا يوقفه
  if (r.clearance_id) return act === 'done' ? { success: true } : { success: false, error: CLEARANCE_LOCKED }
  const update = act === 'done'
    ? { is_completed: true, alert_sent: true }
    : { repeat: 'none', alert_sent: true }
  const { error } = await admin.from('reminders').update(update).eq('id', id)
  if (error) return { success: false, error: 'تعذر الحفظ' }
  // «تم» على تذكير مهمة ⇒ تُنجَز المهمة نفسها
  if (act === 'done' && r.task_id) {
    await admin.from('tasks').update({ status: 'done', done_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', r.task_id)
  }
  return { success: true }
}
