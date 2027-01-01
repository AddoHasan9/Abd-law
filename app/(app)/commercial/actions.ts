/**
 * إجراءات خادم المعاملات التجارية — وتأمين الصلاحيات والسلامة البرمجية
 */
'use server'

import { baghdadDay } from '@/lib/date'
import { requireCompanyEdit, requireRecordAccess } from '@/lib/auth/record-access'
import { getCurrentUserProfile } from '@/lib/auth/require-permission'
import { findCompanyByName } from '@/lib/data/company-name'
import { DbWriteError, dbWrite, rethrowDbError } from '@/lib/data/db-guard'
import { managerWouldChange, setActiveManager } from '@/lib/data/company-managers'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { notifyAssignee } from '@/lib/notices/send'
import type { TxPriority } from '@/types/database'
import { logTimelineEvent } from '@/lib/data/timeline'
import { requirePermission } from '@/lib/auth/require-permission'

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

/** إنشاء معاملة تجارية مع التحقق الصارم من وجود الشركة ونوع الخدمة */
export async function createTransactionAction(formData: FormData) {
  const denied = await requirePermission('transactions', 'create')
  if (denied) return denied

  try {
    const supabase = createAdminClient()

    const type = formData.get('type')?.toString().trim()
    if (!type) {
      return { success: false, error: 'نوع المعاملة/الخدمة مطلوب ولا يمكن تركها فارغة' }
    }

    let company_id = formData.get('company_id')?.toString().trim() || null
    const company_name = formData.get('company_name')?.toString().trim() || null

    if (!company_id && !company_name) {
      return { success: false, error: 'يرجى تحديد الشركة أو كتابة اسمها' }
    }

    if (!company_id && company_name) {
      // شركة موجودة بنفس الاسم؟ (كان يُبحث في ملف مؤقت فارغ فتُنشأ شركة مكررة دائماً)
      const existingCo = await findCompanyByName(company_name)
      if (existingCo) {
        company_id = existingCo.id
      } else {
        const newCoUUID = generateUUID()
        company_id = newCoUUID
        const newCo = {
          id: newCoUUID,
          name: company_name,
          kind: 'محدودة',
          capital: 0,
          external: true,
          status: 'established',
          created_at: new Date().toISOString(),
        }
        try {
          await dbWrite(supabase.from('companies').insert(newCo), 'companies')
        } catch (dbErr) {
          rethrowDbError(dbErr)
        }
      }
    }

    const priority = (formData.get('priority')?.toString().trim() || 'medium') as TxPriority
    const description = formData.get('description')?.toString().trim() || null
    const feeRaw = formData.get('amount')?.toString() || formData.get('fee')?.toString() || '0'
    const fee = parseFloat(feeRaw.replace(/[^0-9.]/g, '')) || null
    const phone = formData.get('client_phone')?.toString().trim() || formData.get('phone')?.toString().trim() || null
    const lawyer_id = formData.get('lawyer_id')?.toString().trim() || null
    const lawyer_name = formData.get('lawyer_name')?.toString().trim() || null

    if (!lawyer_id) {
      return { success: false, error: 'المحامي المكلّف / المسؤول مطلوب (إلزامي)' }
    }

    const txObj = {
      id: generateUUID(),
      type,
      priority,
      status: 'new',
      company_id,
      description,
      fee,
      phone,
      lawyer_id,
      assigned_lawyer_name: lawyer_name || null,
      tx_date: baghdadDay(),
      created_at: new Date().toISOString(),
    }

    try {
      await dbWrite(supabase.from('transactions').insert({
        id: txObj.id,
        type: txObj.type,
        priority: txObj.priority,
        status: txObj.status,
        company_id: txObj.company_id,
        description: txObj.description,
        fee: txObj.fee,
        phone: txObj.phone,
        lawyer_id: txObj.lawyer_id,
        tx_date: txObj.tx_date,
      }), 'transactions')
      await notifyAssignee({ kind: 'tx', id: txObj.id }, txObj.lawyer_id, null)
    } catch (dbErr) {
      rethrowDbError(dbErr)
      // Ignored for disk fallback
    }

    // Log timeline event for transaction creation
    if (company_id) {
      await logTimelineEvent({
        company_id: company_id,
        event_type: 'tx_created',
        title: 'إنشاء معاملة تجارية جديدة',
        description: `نوع الخدمة: ${type} | أولوية المعاملة: ${priority}`,
        actor_name: (await getCurrentUserProfile())?.name || undefined,
      })
    }

    try {
      revalidatePath('/commercial')
      revalidatePath('/commercial/companies')
      revalidatePath(`/commercial/companies/${company_id}`)
      revalidatePath('/dashboard')
    } catch (dbErr) {
    rethrowDbError(dbErr)}

    return { success: true, tx: txObj }
  } catch (err: unknown) {
    console.error('createTransactionAction exception:', err)
    return { success: false, error: 'حدث خطأ أثناء إضافة المعاملة' }
  }
}

/** تعيين أو تغيير المحامي المكلف بالمعاملة */
export async function assignLawyerToTransactionAction(
  txId: string,
  lawyerId: string | null,
  lawyerName: string | null,
  companyId?: string | null
) {
  if (companyId) {
    const access = await requireRecordAccess('companies', companyId)
    if (access) return access
  }

  const rowDenied = await requireRecordAccess('transactions', txId)
  if (rowDenied) return rowDenied

  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied

  try {
    const supabase = createAdminClient()

    try {
      const { data: before } = await supabase.from('transactions').select('lawyer_id').eq('id', txId).maybeSingle()
      await dbWrite(supabase
        .from('transactions')
        .update({
          lawyer_id: lawyerId,
        })
        .eq('id', txId), 'transactions')
      await notifyAssignee({ kind: 'tx', id: txId }, lawyerId, before?.lawyer_id)
    } catch (e) {
      rethrowDbError(e)
      console.warn('Supabase assign lawyer notice:', e)
    }

    const targetCompanyId = companyId || null

    if (targetCompanyId) {
      await logTimelineEvent({
        company_id: targetCompanyId,
        event_type: 'lawyer_assigned',
        title: 'تعيين المحامي المكلف',
        description: lawyerName ? `تم تكليف المحامي: ${lawyerName}` : 'تم إلغاء التكليف الحالي',
        actor_name: (await getCurrentUserProfile())?.name || undefined,
      })
    }

    try {
      revalidatePath('/commercial')
      revalidatePath('/commercial/companies')
      if (targetCompanyId) revalidatePath(`/commercial/companies/${targetCompanyId}`)
      revalidatePath('/dashboard')
    } catch (dbErr) {
    rethrowDbError(dbErr)}

    return { success: true }
  } catch (err) {
    console.error('assignLawyerToTransactionAction exception:', err)
    return { success: false, error: 'تعذر تعيين المحامي المكلف' }
  }
}

/** تعديل تفاصيل وإكمال السجلات غير المكتملة */
export async function updateTransactionDetailsAction(
  txId: string,
  payload: {
    company_id?: string | null
    company_name?: string | null
    type?: string | null
    priority?: string | null
    status?: string | null
    tx_date?: string | null
    fee?: number | null
    description?: string | null
    phone?: string | null
    lawyer_id?: string | null
    lawyer_name?: string | null
    manager_name?: string | null
  }
) {
  const rowDenied = await requireRecordAccess('transactions', txId)
  if (rowDenied) return rowDenied

  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied

  try {
    const supabase = createAdminClient()
    const isSynthetic = txId.startsWith('tx_')
    const realTxId = isSynthetic ? generateUUID() : txId

    // 1. هل يغيّر الطلب بيانات الشركة نفسها؟ ذلك يحتاج صلاحية تعديل الشركات، ويُفحص قبل أي حفظ
    const targetCompanyId = payload.company_id
    let newCompanyName: string | null = null
    let newManager: string | null = null
    if (targetCompanyId) {
      const companyDenied = await requireRecordAccess('companies', targetCompanyId)
      if (companyDenied) return companyDenied
      const { data: company } = await dbWrite(supabase.from('companies').select('name').eq('id', targetCompanyId).single(), 'companies')
      const name = payload.company_name?.trim()
      if (name && name !== company?.name?.trim()) newCompanyName = name
      const manager = payload.manager_name?.trim()
      if (manager && await managerWouldChange(supabase, targetCompanyId, manager)) newManager = manager
      if (newCompanyName || newManager) {
        const editDenied = await requireCompanyEdit(targetCompanyId)
        if (editDenied) return editDenied
      }
      // تُحفظ قبل المعاملة: إن رُفض الاسم لأنه مكرر لا تُضاف معاملة تتكرر عند إعادة المحاولة
      if (newCompanyName) await dbWrite(supabase.from('companies').update({ name: newCompanyName }).eq('id', targetCompanyId), 'companies')
      if (newManager) await setActiveManager(supabase, targetCompanyId, newManager)
    }

    // 2. حفظ المعاملة
    const txDataToSave: Record<string, unknown> = {}
    if (payload.company_id !== undefined) txDataToSave.company_id = payload.company_id
    if (payload.type !== undefined) txDataToSave.type = payload.type
    if (payload.priority !== undefined) txDataToSave.priority = payload.priority
    if (payload.status !== undefined) txDataToSave.status = payload.status
    if (payload.tx_date !== undefined) txDataToSave.tx_date = payload.tx_date
    if (payload.description !== undefined) txDataToSave.description = payload.description
    if (payload.fee !== undefined) txDataToSave.fee = payload.fee
    if (payload.phone !== undefined) txDataToSave.phone = payload.phone
    if (payload.lawyer_id !== undefined) txDataToSave.lawyer_id = payload.lawyer_id

    let existsInDb = false
    let prevLawyer: string | null = null
    if (!isSynthetic) {
      const { data: existingRow } = await supabase
        .from('transactions')
        .select('id, lawyer_id')
        .eq('id', txId)
        .maybeSingle()
      if (existingRow) { existsInDb = true; prevLawyer = existingRow.lawyer_id }
    }

    if (existsInDb) {
      await dbWrite(supabase.from('transactions').update(txDataToSave).eq('id', txId), 'transactions')
    } else {
      const insertObj = {
        id: realTxId,
        type: payload.type || 'formation',
        priority: payload.priority || 'medium',
        status: payload.status || 'new',
        company_id: payload.company_id || null,
        description: payload.description || null,
        fee: payload.fee || null,
        phone: payload.phone || null,
        lawyer_id: payload.lawyer_id || null,
        tx_date: payload.tx_date || baghdadDay(),
        created_at: new Date().toISOString(),
      }
      await dbWrite(supabase.from('transactions').insert(insertObj), 'transactions')
    }
    if (payload.lawyer_id !== undefined) await notifyAssignee({ kind: 'tx', id: realTxId }, payload.lawyer_id, prevLawyer)

    if (targetCompanyId) {
      await logTimelineEvent({
        company_id: targetCompanyId,
        event_type: 'tx_updated',
        title: 'تحديث وتصحيح بيانات المعاملة',
        description: `تم تحديث وتصحيح البيانات بنجاح في النظام.`,
        actor_name: (await getCurrentUserProfile())?.name || undefined,
      })
    }

    try {
      revalidatePath('/commercial')
      revalidatePath('/commercial/companies')
      if (targetCompanyId) revalidatePath(`/commercial/companies/${targetCompanyId}`)
      revalidatePath('/dashboard')
    } catch (dbErr) {
    rethrowDbError(dbErr)}

    const updatedTx: Record<string, unknown> = { id: realTxId, updated_at: new Date().toISOString() }
    for (const k of ['company_id', 'type', 'priority', 'status', 'tx_date', 'fee', 'description', 'phone', 'lawyer_id'] as const) {
      if (payload[k] !== undefined) updatedTx[k] = payload[k]
    }
    if (payload.lawyer_name !== undefined) updatedTx.assigned_lawyer_name = payload.lawyer_name
    return { success: true, updatedTx }
  } catch (err: unknown) {
    console.error('updateTransactionDetailsAction exception:', err)
    return { success: false, error: err instanceof DbWriteError ? err.message : 'حدث خطأ أثناء تعديل بيانات المعاملة' }
  }
}

/** أرشفة المعاملة */
export async function archiveTransactionAction(txId: string, reason?: string) {
  const rowDenied = await requireRecordAccess('transactions', txId)
  if (rowDenied) return rowDenied

  const denied = await requirePermission('transactions', 'close')
  if (denied) return denied

  try {
    const supabase = createAdminClient()
    try {
      await dbWrite(supabase
        .from('transactions')
        .update({ status: 'closed' })
        .eq('id', txId), 'transactions')
    } catch (dbErr) {
    rethrowDbError(dbErr)}

    // سبب الأرشفة في السجل الزمني للشركة (كان يُحفظ في ملف مؤقت فيضيع)
    const { data: tx } = await supabase.from('transactions').select('company_id').eq('id', txId).maybeSingle()
    if (tx?.company_id) {
      await logTimelineEvent({
        company_id: tx.company_id,
        event_type: 'tx_archived',
        title: 'أرشفة معاملة',
        description: reason?.trim() || 'أرشفة من قائمة الخيارات',
        actor_name: (await getCurrentUserProfile())?.name || undefined,
        related_link: '/commercial',
      })
    }

    try {
      revalidatePath('/commercial')
      revalidatePath('/dashboard')
    } catch (dbErr) {
    rethrowDbError(dbErr)}

    return { success: true }
  } catch (err) {
    console.error('archiveTransactionAction exception:', err)
    return { success: false, error: 'تعذر أرشفة المعاملة' }
  }
}

/** حذف المعاملة (مؤمنة مع القائمة السوداء الدائمة) */
export async function deleteTransactionAction(txId: string) {
  const rowDenied = await requireRecordAccess('transactions', txId)
  if (rowDenied) return rowDenied

  const denied = await requirePermission('transactions', 'delete')
  if (denied) return denied

  try {
    const supabase = createAdminClient()
    try {
      await dbWrite(supabase.from('transactions').delete().eq('id', txId), 'transactions')
    } catch (e) {
      rethrowDbError(e)
      console.warn('Supabase transaction delete warning:', e)
    }

    try {
      revalidatePath('/commercial')
      revalidatePath('/commercial/llc')
      revalidatePath('/dashboard')
    } catch (dbErr) {
    rethrowDbError(dbErr)}

    return { success: true }
  } catch (err) {
    console.error('deleteTransactionAction exception:', err)
    return { success: false, error: 'تعذر حذف المعاملة' }
  }
}
