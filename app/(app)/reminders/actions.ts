'use server'

import { applyReminderAct, CLEARANCE_LOCKED, isClearanceReminder } from '@/lib/reminders/act'
import { revalidatePath } from 'next/cache'
import { rethrowDbError } from '@/lib/data/db-guard'
import { createAdminClient } from '@/lib/supabase/server'
import type { ReminderItem, ReminderPriority } from '@/types/database'
import { getCurrentUserProfile } from '@/lib/auth/require-permission'
import { REPEAT_OPTIONS, type ReminderRepeat } from '@/lib/push/time'
import { plain } from '@/lib/text'

/** يقبل فقط مستخدماً فعّالاً موجوداً */
async function validAssignee(supabase: ReturnType<typeof createAdminClient>, id?: string | null): Promise<string | null> {
  if (!id) return null
  const { data } = await supabase.from('profiles').select('id').eq('id', id).eq('active', true).maybeSingle()
  return data?.id || null
}

/** المحامون/الموظفون الفعّالون لاختيار «المحامي المسؤول» في التذكير */
export async function listReminderAssigneesAction(): Promise<{ id: string; name: string }[]> {
  if (!await getCurrentUserProfile()) return []
  const supabase = createAdminClient()
  const { data } = await supabase.from('profiles').select('id, name').eq('active', true).order('name')
  return (data || []) as { id: string; name: string }[]
}

/** التذكير الخاص لا وجود له عند غير صاحبه */
const mine = (userId: string) => `is_private.eq.false,owner_id.eq.${userId}`

function safeRepeat(r: unknown): ReminderRepeat {
  return REPEAT_OPTIONS.some(o => o.value === r) ? (r as ReminderRepeat) : 'none'
}


export async function getRemindersAction(filter?: 'active' | 'completed' | 'archived' | 'all' | 'pending') {
  const me = await getCurrentUserProfile()
  if (!me) return { success: false, data: [], error: 'الحساب غير مخول' }
  try {
    const supabase = createAdminClient()
    let query = supabase.from('reminders').select('*').or(mine(me.id)).order('created_at', { ascending: false })

    if (filter === 'completed') {
      query = query.eq('is_completed', true).eq('is_archived', false)
    } else if (filter === 'archived') {
      query = query.eq('is_archived', true)
    } else if (filter === 'active' || filter === 'pending' || !filter) {
      query = query.eq('is_completed', false).eq('is_archived', false)
    }

    const { data, error } = await query.limit(300)
    if (error || !data) {
      console.error('getRemindersAction DB error:', error?.message)
      return { success: false, data: [] as ReminderItem[] }
    }
    let items = data as ReminderItem[]

    // نجلب أسماء الشركات والأشخاص المذكورين فقط، لا الجداول كاملة (هذه الدالة تُستدعى دورياً)
    const companyIds = [...new Set(items.map(i => i.company_id).filter((v): v is string => !!v))]
    const personIds = [...new Set(items.map(i => i.assignee_id || i.owner_id).filter((v): v is string => !!v))]
    const [compRes, profRes] = await Promise.all([
      companyIds.length ? supabase.from('companies').select('id, name').in('id', companyIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
      personIds.length ? supabase.from('profiles').select('id, name').in('id', personIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    ])
    const compMap = new Map<string, string>(((compRes?.data || []) as { id: string; name: string }[]).filter(c => c.id && c.name).map(c => [c.id, c.name]))
    const profMap = new Map<string, string>(((profRes?.data || []) as { id: string; name: string }[]).map(p => [p.id, p.name]))

    // Populate company_name for each item from compMap
    items = items.map(item => ({
      ...item,
      title: plain(item.title),
      notes: item.notes && plain(item.notes),
      company_name: item.company_id ? (compMap.get(item.company_id) || item.company_name || null) : null,
      // اسم المحامي المسؤول (يصله التنبيه)؛ بلا تعيين = صاحب التذكير
      assignee_name: profMap.get(item.assignee_id || item.owner_id || '') || null,
    }))

    // Automatic trigger check for due reminders
    // تنبيهات التذكيرات صارت من الجدولة (/api/push/dispatch كل 5 دقائق، بتوقيت بغداد، لصاحب التذكير فقط)

    return { success: true, data: items }
  } catch (err) {
    rethrowDbError(err)
    console.error('getRemindersAction error:', err)
    return { success: false, data: [] as ReminderItem[] }
  }
}

export async function createReminderAction(payload: {
  title: string
  notes?: string
  company_id?: string
  priority?: ReminderPriority
  due_date?: string
  due_time?: string
  repeat?: ReminderRepeat
  assignee_id?: string
  is_private?: boolean
}) {
  const profile = await getCurrentUserProfile()
  if (!profile) {
    return { success: false, error: 'يجب تسجيل الدخول لإنشاء تذكير' }
  }

  try {
    const supabase = createAdminClient()

    if (!payload.title?.trim()) {
      return { success: false, error: 'عنوان التذكير مطلوب' }
    }

    const newReminder: ReminderItem = {
      id: 'rem_' + Math.random().toString(36).substring(2, 9),
      title: payload.title.trim(),
      notes: payload.notes?.trim() || null,
      company_id: payload.company_id || null,
      priority: payload.priority || 'medium',
      due_date: payload.due_date || null,
      due_time: payload.due_time || null,
      is_completed: false,
      is_archived: false,
      alert_sent: false,
      created_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('reminders')
      .insert({
        title: newReminder.title,
        notes: newReminder.notes,
        company_id: newReminder.company_id,
        priority: newReminder.priority,
        due_date: newReminder.due_date,
        due_time: newReminder.due_time,
        // صاحب التذكير ⇒ التنبيه يصل لأجهزته فقط (كان لا يُحفظ فيصل للجميع)
        owner_id: profile.id,
        // المحامي المسؤول: يصله التنبيه وحده (افتراضياً منشئ التذكير)
        assignee_id: (!payload.is_private && await validAssignee(supabase, payload.assignee_id)) || profile.id,
        is_private: payload.is_private === true,
        // التكرار يحتاج تاريخاً؛ بلا تاريخ يبقى «مرة واحدة»
        repeat: newReminder.due_date ? safeRepeat(payload.repeat) : 'none',
        is_completed: false,
        is_archived: false,
        alert_sent: false,
      })
      .select()
      .single()

    if (error || !data) {
      console.error('createReminderAction DB error:', error?.message)
      return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }
    }

    revalidatePath('/dashboard')
    revalidatePath('/reminders')
    revalidatePath('/commercial')

    return { success: true, data: data || newReminder }
  } catch (err: unknown) {
    rethrowDbError(err)
    console.error('createReminderAction error, fallback saving:', err)
    return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }
  }
}

export async function updateReminderAction(
  id: string,
  payload: {
    title?: string
    notes?: string
    company_id?: string
    priority?: ReminderPriority
    due_date?: string
    due_time?: string
    repeat?: ReminderRepeat
    assignee_id?: string
    is_private?: boolean
  }
) {
  const profile = await getCurrentUserProfile()
  if (!profile) {
    return { success: false, error: 'يجب تسجيل الدخول لتعديل التذكير' }
  }

  if (await isClearanceReminder(id)) return { success: false, error: CLEARANCE_LOCKED }

  try {
    const supabase = createAdminClient()
    const updateData: Record<string, unknown> = {}

    if (payload.title !== undefined) updateData.title = payload.title.trim()
    if (payload.notes !== undefined) updateData.notes = payload.notes.trim() || null
    if (payload.company_id !== undefined) updateData.company_id = payload.company_id || null
    if (payload.priority !== undefined) updateData.priority = payload.priority
    if (payload.due_date !== undefined) updateData.due_date = payload.due_date || null
    if (payload.due_time !== undefined) updateData.due_time = payload.due_time || null
    if (payload.repeat !== undefined) updateData.repeat = safeRepeat(payload.repeat)
    if (payload.assignee_id !== undefined) {
      const a = await validAssignee(supabase, payload.assignee_id)
      if (a) updateData.assignee_id = a
    }
    if (payload.is_private !== undefined) {
      const { data: r } = await supabase.from('reminders').select('owner_id').eq('id', id).maybeSingle()
      if (payload.is_private && r?.owner_id !== profile.id) return { success: false, error: 'صاحب التذكير وحده يجعله خاصاً' }
      updateData.is_private = payload.is_private
      if (payload.is_private) updateData.assignee_id = profile.id
    }
    if (payload.due_date !== undefined && !payload.due_date) updateData.repeat = 'none'
    // تغيير الموعد أو التكرار ⇒ يُنبَّه من جديد (كان التذكير المُنبَّه سابقاً لا يعود أبداً)
    if (payload.due_date !== undefined || payload.due_time !== undefined || payload.repeat !== undefined) updateData.alert_sent = false

    const { error } = await supabase
      .from('reminders')
      .update(updateData)
      .eq('id', id).or(mine(profile.id))

    if (error) return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }

    revalidatePath('/dashboard')
    revalidatePath('/reminders')
    return { success: true }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل تعديل التذكير'
    return { success: false, error: message }
  }
}

export async function toggleReminderCompleteAction(id: string, is_completed: boolean) {
  const profile = await getCurrentUserProfile()
  if (!profile) {
    return { success: false, error: 'يجب تسجيل الدخول لتحديث حالة التذكير' }
  }

  if (await isClearanceReminder(id)) return { success: false, error: CLEARANCE_LOCKED }

  try {
    const supabase = createAdminClient()
    const { error } = await supabase
      .from('reminders')
      .update({ is_completed })
      .eq('id', id).or(mine(profile.id))

    if (error) return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }

    revalidatePath('/dashboard')
    revalidatePath('/reminders')
    return { success: true }
  } catch (dbErr) {
    rethrowDbError(dbErr)
    return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }
  }
}

export async function toggleReminderArchiveAction(id: string, is_archived: boolean) {
  const profile = await getCurrentUserProfile()
  if (!profile) {
    return { success: false, error: 'يجب تسجيل الدخول لأرشفة التذكير' }
  }

  if (await isClearanceReminder(id)) return { success: false, error: CLEARANCE_LOCKED }

  try {
    const supabase = createAdminClient()
    const { error } = await supabase
      .from('reminders')
      .update({ is_archived })
      .eq('id', id).or(mine(profile.id))

    if (error) return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }

    revalidatePath('/dashboard')
    revalidatePath('/reminders')
    return { success: true }
  } catch (dbErr) {
    rethrowDbError(dbErr)
    return { success: false, error: 'تعذّر الحفظ في قاعدة البيانات. تحقق من الاتصال وحاول مجدداً' }
  }
}

export async function deleteReminderAction(id: string) {
  const profile = await getCurrentUserProfile()
  if (!profile) {
    return { success: false, error: 'يجب تسجيل الدخول لحذف التذكير' }
  }

  if (await isClearanceReminder(id)) return { success: false, error: CLEARANCE_LOCKED }

  try {
    const supabase = createAdminClient()
    const { error } = await supabase
      .from('reminders')
      .delete()
      .eq('id', id).or(mine(profile.id))

    if (error) return { success: false, error: 'تعذّر الحذف من قاعدة البيانات. حاول مجدداً' }

    revalidatePath('/dashboard')
    revalidatePath('/reminders')
    return { success: true }
  } catch (dbErr) {
    rethrowDbError(dbErr)
    return { success: false, error: 'تعذّر الحذف من قاعدة البيانات. حاول مجدداً' }
  }
}


/** زر «إيقاف» على بطاقة التذكير: يوقف التكرار والتنبيهات ويبقي التذكير ظاهراً */
export async function stopReminderAction(id: string) {
  const profile = await getCurrentUserProfile()
  if (!profile) return { success: false, error: 'يجب تسجيل الدخول' }
  const res = await applyReminderAct(profile, id, 'stop')
  if (res.success) revalidatePath('/reminders')
  return res
}
