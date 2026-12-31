'use server'

import { requireRecordAccess } from '@/lib/auth/record-access'
import { baghdadDay } from '@/lib/date'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { logTimelineEvent } from '@/lib/data/timeline'
import { getWorkflowStatusConfig, StatusUpdatePayload, AuditLogItem } from '@/lib/workflow-status'
import { getCurrentUserProfile, requirePermission } from '@/lib/auth/require-permission'
import { logUserAuditAction } from '@/lib/data/audit'

/** سجل مولّد من قسم آخر (حالته تُدار من قسمه)، أو سجل خارج صلاحية المستخدم */
const MANAGED_ELSEWHERE = 'لا يمكن تغيير الحالة من هنا: إما أن السجل خارج صلاحيتك، أو تُدار حالته من قسمه الخاص (الهويات أو التحاسب الضريبي أو تأسيس الشركات). افتحه من هناك.'
const CLOSING_WORKFLOW_STATUSES = ['completed', 'closed', 'cancelled']

/** Updates status in Supabase and disk store, logs to Timeline, records Audit Log, and prepares WhatsApp draft if needed. */
export async function updateWorkflowStatusAction(payload: StatusUpdatePayload) {
  const category = payload.entityType === 'company' ? 'companies' : 'transactions'
  const action = payload.entityType === 'company'
    ? 'edit'
    : (CLOSING_WORKFLOW_STATUSES.includes(payload.toStatus) ? 'close' : 'edit')
  const denied = await requirePermission(category, action)
  if (denied) return denied

  const isCompany = payload.entityType === 'company'
  const rowDenied = await requireRecordAccess(isCompany ? 'companies' : 'transactions', payload.entityId)
  if (rowDenied) return isCompany ? rowDenied : { success: false, error: MANAGED_ELSEWHERE }

  try {
    const { entityId, entityType = 'transaction', fromStatus, toStatus, notes, reasons } = payload
    // اسم المنفّذ من الحساب المسجل (لا يُؤخذ من المتصفح — كان ثابتاً «محمد أحمد»)
    const actorName = (await getCurrentUserProfile())?.name || 'مستخدم النظام'
    const fromConfig = getWorkflowStatusConfig(fromStatus)
    const toConfig = getWorkflowStatusConfig(toStatus)
    const now = new Date()

    let targetCompanyId: string | null = isCompany ? entityId : null

    // Build detail description for Timeline and Audit Log
    let reasonDetail = ''
    if (Array.isArray(reasons) && reasons.length > 0) {
      reasonDetail = `الأسباب: ${reasons.join(' ، ')}`
    } else if (typeof reasons === 'string' && reasons.trim()) {
      reasonDetail = `السبب: ${reasons.trim()}`
    }

    let notesDetail = ''
    if (notes && notes.trim()) {
      notesDetail = `ملاحظات: ${notes.trim()}`
    }

    const extraDetail = [reasonDetail, notesDetail].filter(Boolean).join(' | ')

    // 1. قاعدة البيانات — أي خطأ يُعاد للواجهة (كان يُتجاهل فلا تُحفظ الحالة)
    try {
      const supabase = createAdminClient()
      if (entityType === 'company') {
        const { error } = await supabase.from('companies').update({ status: toStatus }).eq('id', entityId)
        if (error) throw error
      } else {
        // حالة المعاملة فقط — حالة الشركة تحددها محطات التأسيس والوديعة، لا حالة معاملة
        // (كانت تُنسخ لحالة الشركة فتصبح الشركة «ملغاة» أو «مكتملة» بسبب معاملة هوية مثلاً)
        const { data: updated, error } = await supabase.from('transactions').update({ status: toStatus }).eq('id', entityId).select('id, company_id')
        if (error) throw error
        if (!updated?.length) return { success: false, error: MANAGED_ELSEWHERE }
        targetCompanyId = updated[0].company_id
      }
    } catch (e) {
      console.error('updateWorkflowStatusAction DB error:', e)
      return { success: false, error: 'تعذّر حفظ الحالة في قاعدة البيانات. حاول مجدداً' }
    }

    // 2. سجل زمني تلقائي
    if (targetCompanyId) {
      const timelineDescription = `تم تغيير حالة سير العمل من (${fromConfig.label}) إلى (${toConfig.label})${
        extraDetail ? ` - ${extraDetail}` : ''
      }`

      await logTimelineEvent({
        company_id: targetCompanyId,
        event_type: 'status_change',
        title: 'تغيير حالة سير العمل',
        description: timelineDescription,
        actor_name: actorName,
        related_link: `/commercial/companies/${targetCompanyId}`,
      })
    }

    // 4. Create Permanent Audit Log Entry
    const auditId = 'aud_' + Math.random().toString(36).substring(2, 9)
    const auditEntry: AuditLogItem = {
      id: auditId,
      user: actorName,
      date: baghdadDay(now),
      time: now.toTimeString().slice(0, 8),
      previousStatus: fromConfig.label,
      newStatus: toConfig.label,
      entityType: entityType === 'company' ? 'شركة' : 'معاملة',
      entityId: entityId,
      notesOrReasons: extraDetail || null,
      created_at: now.toISOString(),
    }

    // سجل تدقيق دائم (بدل ملف مؤقت)
    const actorProfile = await getCurrentUserProfile()
    await logUserAuditAction({
      userId: actorProfile?.id ?? null,
      userName: actorName,
      userEmail: actorProfile?.email ?? null,
      userRole: actorProfile?.role ?? null,
      action: 'update',
      category: entityType === 'company' ? 'companies' : 'transactions',
      entityType: entityType === 'company' ? 'شركة' : 'معاملة',
      entityId,
      details: `تغيير الحالة: ${auditEntry.previousStatus} ← ${auditEntry.newStatus}${extraDetail ? ` — ${extraDetail}` : ''}`,
    })

    // Revalidate paths across the ERP
    try {
      revalidatePath('/commercial')
      revalidatePath('/commercial/companies')
      if (targetCompanyId) {
        revalidatePath(`/commercial/companies/${targetCompanyId}`)
      }
      revalidatePath('/dashboard')
      revalidatePath('/settings/audit')
    } catch (revalErr) {
      console.warn('revalidatePath notice:', revalErr)
    }

    return { success: true, newStatus: toStatus }
  } catch (err: unknown) {
    console.error('updateWorkflowStatusAction error:', err)
    return { success: false, error: 'حدث خطأ أثناء تحديث حالة سير العمل' }
  }
}
