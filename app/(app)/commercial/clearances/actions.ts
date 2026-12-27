'use server'

/** موافقة الداخلية / الأمن الوطني: تحديد الحاجة لها وتسجيل خطواتها */
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { getCurrentUserProfile, requirePermission } from '@/lib/auth/require-permission'
import { requireRecordAccess } from '@/lib/auth/record-access'
import { logTimelineEvent } from '@/lib/data/timeline'
import { baghdadNow } from '@/lib/push/time'
import { AUTHORITIES, authorityLabel, type Authority } from '@/lib/clearance/model'
import { readClearanceRow, syncClearanceReminder, type ClearanceRow } from '@/lib/clearance/store'

type Result = { success: true; data: ClearanceRow } | { success: false; error: string }
export type ClearanceStep = 'receipt' | 'letter' | 'approved'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const COLUMN = { receipt: 'receipt_date', letter: 'letter_date', approved: 'approved_date' } as const
const DONE_TITLE = { receipt: 'عمل وصل الأدلة الجنائية', letter: 'إصدار كتاب المسجل إلى', approved: 'وصول موافقة' } as const

async function guard(companyId: string) {
  return (await requirePermission('companies', 'edit')) || (await requireRecordAccess('companies', companyId))
}

async function finish(companyId: string): Promise<Result> {
  const admin = createAdminClient()
  await syncClearanceReminder(admin, companyId)
  const data = await readClearanceRow(admin, companyId)
  if (!data) return { success: false, error: 'الشركة غير موجودة' }
  for (const p of ['/commercial/clearances', '/commercial/companies', '/commercial/deposits', '/dashboard', '/reminders', `/commercial/companies/${companyId}`]) revalidatePath(p)
  return { success: true, data }
}

export async function getClearanceAction(companyId: string): Promise<ClearanceRow | null> {
  if ((await requirePermission('companies', 'view')) || (await requireRecordAccess('companies', companyId))) return null
  return readClearanceRow(createAdminClient(), companyId)
}

/** جواب «بيها داخلية؟» — تغييره إلى «لا» يحذف التذكير ويُبقي التواريخ المسجلة */
export async function setClearanceRequiredAction(companyId: string, required: boolean, authority?: Authority | null): Promise<Result> {
  const denied = await guard(companyId)
  if (denied) return denied
  const me = await getCurrentUserProfile()
  const admin = createAdminClient()
  const row = { required: Boolean(required), authority: required && authority && Object.hasOwn(AUTHORITIES, authority) ? authority : null, updated_at: new Date().toISOString() }
  const { data: old } = await admin.from('company_clearances').select('company_id').eq('company_id', companyId).maybeSingle()
  const { error } = old
    ? await admin.from('company_clearances').update(row).eq('company_id', companyId)
    : await admin.from('company_clearances').insert({ ...row, company_id: companyId, created_by: me?.id ?? null })
  if (error) { console.error('setClearanceRequiredAction:', error.message); return { success: false, error: 'تعذر الحفظ. حاول مجدداً' } }
  return finish(companyId)
}

/** تسجيل خطوة بتاريخها، أو التراجع عنها (date = null) */
export async function setClearanceStepAction(companyId: string, step: ClearanceStep, date: string | null, letterNo?: string): Promise<Result> {
  const denied = await guard(companyId)
  if (denied) return denied
  if (!Object.hasOwn(COLUMN, step)) return { success: false, error: 'خطوة غير صالحة' }
  if (date !== null && !DATE_RE.test(date)) return { success: false, error: 'حدد التاريخ' }
  if (date && date > baghdadNow().date) return { success: false, error: 'التاريخ لا يمكن أن يكون بعد اليوم' }
  const admin = createAdminClient()
  const current = (await readClearanceRow(admin, companyId))?.clearance
  if (!current?.required) return { success: false, error: 'حدد أولاً أن الشركة تحتاج موافقة' }
  if (date) {
    if (step === 'letter' && !current.receipt_date) return { success: false, error: 'سجّل وصل الأدلة الجنائية أولاً' }
    if (step === 'approved' && !current.letter_date) return { success: false, error: 'سجّل تاريخ الكتاب أولاً' }
    const prev = step === 'letter' ? current.receipt_date : step === 'approved' ? current.letter_date : null
    if (prev && date < prev) return { success: false, error: `التاريخ أقدم من الخطوة السابقة (${prev})` }
  }
  // التراجع عن خطوة يلغي ما بعدها
  const patch: Record<string, string | null> = { [COLUMN[step]]: date }
  if (step === 'letter') { patch.letter_no = date ? String(letterNo || '').trim().slice(0, 100) || null : null; patch.last_check = null }
  if (!date && step === 'receipt') Object.assign(patch, { letter_date: null, letter_no: null, last_check: null, approved_date: null })
  if (!date && step === 'letter') patch.approved_date = null
  const { error } = await admin.from('company_clearances').update({ ...patch, updated_at: new Date().toISOString() }).eq('company_id', companyId)
  if (error) { console.error('setClearanceStepAction:', error.message); return { success: false, error: 'تعذر الحفظ. حاول مجدداً' } }
  if (date) {
    await logTimelineEvent({
      company_id: companyId, event_type: 'note', related_link: `/commercial/companies/${companyId}`,
      title: `${DONE_TITLE[step]}${step === 'receipt' ? '' : ` ${authorityLabel(current)}`} بتاريخ ${date}`,
    })
  }
  return finish(companyId)
}

/** «راجعت المسجل وما وصلت»: يرجع التذكير بعد 3 أيام */
export async function recheckClearanceAction(companyId: string): Promise<Result> {
  const denied = await guard(companyId)
  if (denied) return denied
  const { error } = await createAdminClient().from('company_clearances')
    .update({ last_check: baghdadNow().date, updated_at: new Date().toISOString() }).eq('company_id', companyId)
  if (error) return { success: false, error: 'تعذر الحفظ. حاول مجدداً' }
  return finish(companyId)
}
