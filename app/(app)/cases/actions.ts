'use server'
/**
 * عمليات قسم الدعاوي. التذكير (الجلسة القادمة ومدة الطعن) يمرّ عبر جدول reminders ليصل كإشعار هاتف.
 * الصلاحيات: نفس صلاحيات المعاملات (عرض / إضافة / تعديل / حذف).
 */
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { notifyAssignee } from '@/lib/notices/send'
import { getCurrentUserProfile, requirePermission } from '@/lib/auth/require-permission'
import { hhmm, reminderDueFor } from '@/lib/tasks/model'
import {
CASE_STAGES, CASE_STATUS, CASE_TYPES, CLIENT_ROLES, COMPLAINTS, EMPLOYEE_STATUS, caseTitle, isOpenCase, openSession,
type CaseInput, type DecisionInput, type LegalCase, type PaymentInput, type SessionInput,
} from '@/lib/cases/model'

type Result<T = undefined> = { success: true; data?: T } | { success: false; error: string }
type Admin = ReturnType<typeof createAdminClient>

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLUMNS = 'id, subject, case_no, court, case_type, stage, status, client_name, client_role, opponent_name, opponent_lawyer, company_id, assignee_id, owner_id, filed_date, claim_amount, notes, decision_text, decision_date, notified_date, appeal_deadline, created_at, client_kind, complaints, current_state, opponent_phone, employee_status, job_title, work_start, work_end, last_salary, payments:case_payments(id, amount, paid_on, note), sessions:case_sessions(id, case_id, session_date, session_time, purpose, result, remind_before), companies(name), assignee:profiles!cases_assignee_id_fkey(name)'

const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max) || null
const date = (v: unknown) => (typeof v === 'string' && DATE_RE.test(v) ? v : null)
const pick = <T extends object>(v: unknown, from: T, fallback: keyof T) => (typeof v === 'string' && Object.hasOwn(from, v) ? v as keyof T : fallback)

const money = (v: unknown) => { const n = v == null || v === '' ? NaN : Number(v); return Number.isFinite(n) && n >= 0 ? n : null }

function refresh() {
  revalidatePath('/cases')
  revalidatePath('/reminders')
}

type Row = Omit<LegalCase, 'company_name' | 'assignee_name'> & { companies: { name: string } | null; assignee: { name: string } | null }
const toCase = ({ companies, assignee, ...r }: Row): LegalCase => ({ ...r, sessions: r.sessions || [], payments: r.payments || [], company_name: companies?.name || null, assignee_name: assignee?.name || null })

async function readCase(admin: Admin, id: string): Promise<LegalCase | null> {
  if (!UUID_RE.test(id)) return null
  const { data } = await admin.from('cases').select(COLUMNS).eq('id', id).maybeSingle()
  return data ? toCase(data as unknown as Row) : null
}

/** تذكير واحد لكل نوع: يُنشأ أو يُحدَّث أو يُحذف حسب حالة الدعوى */
async function syncReminders(admin: Admin, c: LegalCase) {
  const session = isOpenCase(c) ? openSession(c) : null
  const wanted = [
    {
      kind: 'session',
      due: session ? reminderDueFor(session.session_date, session.session_time, session.remind_before) : null,
      title: `جلسة: ${caseTitle(c)}`,
      notes: session ? [caseTitle(c) !== c.subject ? `📁 ${c.subject}` : '', `⚖️ ${c.court || 'المحكمة غير محددة'}`, `📅 ${session.session_date}${session.session_time ? ` · ${hhmm(session.session_time)}` : ''}`, session.purpose ? `📝 ${session.purpose}` : ''] : [],
    },
    {
      kind: 'appeal',
      // قبل انتهاء المدة بثلاثة أيام، الساعة 9 صباحاً
      due: c.status === 'decided' && c.appeal_deadline ? reminderDueFor(c.appeal_deadline, '09:00', 3 * 1440) : null,
      title: `مدة الطعن: ${caseTitle(c)}`,
      notes: [`⏳ آخر يوم للطعن ${c.appeal_deadline}`, c.case_no ? `📁 ${c.case_no}` : ''],
    },
  ]
  for (const w of wanted) {
    const { data: old } = await admin.from('reminders').select('id, due_date, due_time').eq('case_id', c.id).eq('case_kind', w.kind).maybeSingle()
    if (!w.due) {
      if (old) await admin.from('reminders').delete().eq('id', old.id)
      continue
    }
    const row = {
      title: w.title, notes: w.notes.filter(Boolean).join('\n'), due_date: w.due.date, due_time: w.due.time, priority: 'high',
      owner_id: c.owner_id, assignee_id: c.assignee_id || c.owner_id, company_id: c.company_id, case_id: c.id, case_kind: w.kind,
    }
    if (!old) await admin.from('reminders').insert({ ...row, repeat: 'none', is_completed: false, is_archived: false, alert_sent: false })
    else {
      const moved = old.due_date !== w.due.date || hhmm(old.due_time) !== w.due.time
      await admin.from('reminders').update(moved ? { ...row, alert_sent: false, is_completed: false } : row).eq('id', old.id)
    }
  }
}

async function finish(admin: Admin, id: string): Promise<Result<LegalCase>> {
  const saved = await readCase(admin, id)
  if (!saved) return { success: false, error: 'الدعوى غير موجودة' }
  await syncReminders(admin, saved)
  refresh()
  return { success: true, data: saved }
}

export async function listCasesAction(): Promise<Result<LegalCase[]>> {
  const denied = await requirePermission('transactions', 'view')
  if (denied) return denied
  const { data, error } = await createAdminClient().from('cases').select(COLUMNS).order('created_at', { ascending: false }).limit(500)
  if (error) { console.error('listCasesAction:', error.message); return { success: false, error: 'تعذر تحميل الدعاوي' } }
  return { success: true, data: (data as unknown as Row[]).map(toCase) }
}

export async function caseFormOptionsAction(): Promise<Result<{ companies: { id: string; name: string }[]; people: { id: string; name: string }[]; me: string }>> {
  const profile = await getCurrentUserProfile()
  if (!profile) return { success: false, error: 'يجب تسجيل الدخول' }
  const admin = createAdminClient()
  const [c, p] = await Promise.all([
    admin.from('companies').select('id, name').order('name'),
    admin.from('profiles').select('id, name').eq('active', true).order('name'),
  ])
  return { success: true, data: { companies: c.data || [], people: p.data || [], me: profile.id } }
}

function sessionRow(s: SessionInput) {
  const session_date = date(s.date)
  if (!session_date) return null
  return {
    session_date,
    session_time: s.time && TIME_RE.test(s.time) ? s.time.slice(0, 5) : null,
    purpose: text(s.purpose, 300),
    remind_before: s.remind_before == null ? null : Math.max(0, Math.min(10080, Math.round(Number(s.remind_before)) || 0)),
  }
}

function paymentRow(p: PaymentInput) {
  const amount = money(p.amount), paid_on = date(p.paid_on)
  return amount && paid_on ? { amount, paid_on, note: text(p.note, 300) } : null
}

export async function saveCaseAction(input: CaseInput, id?: string, firstSession?: SessionInput | null, firstPayment?: PaymentInput | null): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', id ? 'edit' : 'create')
  if (denied) return denied
  const me = await getCurrentUserProfile()
  const case_type = pick(input.case_type, CASE_TYPES, 'labor'), labor = case_type === 'labor'
  const complaints = labor ? COMPLAINTS.filter(x => input.complaints?.includes(x)) : []
  const subject = text(input.subject, 300) || text(complaints.join('، '), 300), client_name = text(input.client_name, 200)
  const opponent_name = text(input.opponent_name, 200)
  const work_start = labor ? date(input.work_start) : null, work_end = labor ? date(input.work_end) : null
  if (labor && !opponent_name) return { success: false, error: 'اكتب اسم الموظف' }
  if (!subject) return { success: false, error: labor ? 'اختر نوع الشكوى أو اكتب موضوع الدعوى' : 'اكتب موضوع الدعوى' }
  if (work_start && work_end && work_end < work_start) return { success: false, error: 'تاريخ ترك العمل قبل تاريخ المباشرة' }
  if (!client_name) return { success: false, error: 'اكتب اسم الموكل' }
  if (id && !UUID_RE.test(id)) return { success: false, error: 'الدعوى غير موجودة' }
  const admin = createAdminClient()
  const row = {
    subject, client_name, opponent_name, case_type, complaints, work_start, work_end,
    client_kind: input.client_kind === 'person' ? 'person' : 'company', current_state: text(input.current_state, 1000), opponent_phone: text(input.opponent_phone, 30),
    employee_status: labor ? pick(input.employee_status, EMPLOYEE_STATUS, 'former') : null, job_title: labor ? text(input.job_title, 120) : null, last_salary: labor ? money(input.last_salary) : null,
    case_no: text(input.case_no, 100), court: text(input.court, 200),
    stage: pick(input.stage, CASE_STAGES, 'first'),
    client_role: pick(input.client_role, CLIENT_ROLES, 'plaintiff'),
    opponent_lawyer: text(input.opponent_lawyer, 200),
    company_id: input.client_kind !== 'person' && input.company_id && UUID_RE.test(input.company_id) ? input.company_id : null,
    assignee_id: input.assignee_id && UUID_RE.test(input.assignee_id) ? input.assignee_id : me!.id,
    filed_date: date(input.filed_date), claim_amount: money(input.claim_amount),
    notes: text(input.notes, 4000), updated_at: new Date().toISOString(),
  }
  const { data: before } = id ? await admin.from('cases').select('assignee_id').eq('id', id).maybeSingle() : { data: null }
  const { data, error } = id
    ? await admin.from('cases').update(row).eq('id', id).select('id').single()
    : await admin.from('cases').insert({ ...row, owner_id: me!.id }).select('id').single()
  if (error || !data) { console.error('saveCaseAction:', error?.message); return { success: false, error: 'تعذر حفظ الدعوى' } }
  const session = !id && firstSession ? sessionRow(firstSession) : null
  if (session) {
    const { error: e } = await admin.from('case_sessions').insert({ ...session, case_id: data.id, created_by: me!.id })
    if (e) return { success: false, error: 'حُفظت الدعوى، لكن تعذر حفظ موعد الجلسة. افتحها وأضف الجلسة' }
  }
  const payment = !id && firstPayment ? paymentRow(firstPayment) : null
  if (payment) {
    const { error: e } = await admin.from('case_payments').insert({ ...payment, case_id: data.id, created_by: me!.id })
    if (e) return { success: false, error: 'حُفظت الدعوى، لكن تعذر حفظ المبلغ المدفوع. افتحها وأضف الدفعة' }
  }
  await notifyAssignee({
    from: me!, next: row.assignee_id, prev: before?.assignee_id, what: `دعوى ${opponent_name || client_name}`, url: `/cases?c=${data.id}`,
    body: [subject, row.court, session && `الجلسة ${session.session_date}`].filter(Boolean).join('\n'),
  })
  return finish(admin, data.id)
}

/** دفعة دفعناها للموظف (أو للخصم) */
export async function addPaymentAction(caseId: string, input: PaymentInput): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  const row = paymentRow(input)
  if (!row) return { success: false, error: 'اكتب المبلغ وتاريخ الدفع' }
  const me = await getCurrentUserProfile()
  const admin = createAdminClient()
  if (!await readCase(admin, caseId)) return { success: false, error: 'الدعوى غير موجودة' }
  const { error } = await admin.from('case_payments').insert({ ...row, case_id: caseId, created_by: me!.id })
  if (error) return { success: false, error: 'تعذر حفظ الدفعة' }
  return finish(admin, caseId)
}

export async function deletePaymentAction(caseId: string, paymentId: string): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  const admin = createAdminClient()
  const { error } = await admin.from('case_payments').delete().eq('id', paymentId).eq('case_id', caseId)
  if (error) return { success: false, error: 'تعذر حذف الدفعة' }
  return finish(admin, caseId)
}

/** موعد جلسة جديد */
export async function addSessionAction(caseId: string, input: SessionInput): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  const row = sessionRow(input)
  if (!row) return { success: false, error: 'حدد تاريخ الجلسة' }
  const me = await getCurrentUserProfile()
  const admin = createAdminClient()
  if (!await readCase(admin, caseId)) return { success: false, error: 'الدعوى غير موجودة' }
  const { error } = await admin.from('case_sessions').insert({ ...row, case_id: caseId, created_by: me!.id })
  if (error) return { success: false, error: 'تعذر حفظ الجلسة' }
  return finish(admin, caseId)
}

/** نتيجة الجلسة، ومعها موعد الجلسة التالية بخطوة واحدة */
export async function recordResultAction(caseId: string, sessionId: string, result: string, next?: SessionInput | null): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  const outcome = text(result, 2000)
  if (!outcome) return { success: false, error: 'اكتب ما جرى في الجلسة' }
  const nextRow = next?.date ? sessionRow(next) : null
  if (next?.date && !nextRow) return { success: false, error: 'تاريخ الجلسة التالية غير صالح' }
  const me = await getCurrentUserProfile()
  const admin = createAdminClient()
  const { data, error } = await admin.from('case_sessions').update({ result: outcome }).eq('id', sessionId).eq('case_id', caseId).select('id').maybeSingle()
  if (error || !data) return { success: false, error: 'تعذر حفظ نتيجة الجلسة' }
  await admin.from('cases').update({ current_state: outcome.slice(0, 1000), updated_at: new Date().toISOString() }).eq('id', caseId) // آخر نتيجة = وين وصلت
  if (nextRow) {
    const { error: e } = await admin.from('case_sessions').insert({ ...nextRow, case_id: caseId, created_by: me!.id })
    if (e) return { success: false, error: 'حُفظت النتيجة، لكن تعذر حفظ الجلسة التالية. أضفها يدوياً' }
  }
  return finish(admin, caseId)
}

export async function deleteSessionAction(caseId: string, sessionId: string): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  const admin = createAdminClient()
  const { error } = await admin.from('case_sessions').delete().eq('id', sessionId).eq('case_id', caseId)
  if (error) return { success: false, error: 'تعذر حذف الجلسة' }
  return finish(admin, caseId)
}

/** تغيير الحالة، وتسجيل الحكم ومدة الطعن */
export async function setDecisionAction(caseId: string, input: DecisionInput): Promise<Result<LegalCase>> {
  const denied = await requirePermission('transactions', input.status === 'closed' ? 'close' : 'edit')
  if (denied) return denied
  if (!Object.hasOwn(CASE_STATUS, input.status) || !UUID_RE.test(caseId)) return { success: false, error: 'حالة غير صالحة' }
  const admin = createAdminClient()
  const patch = input.status === 'decided'
    ? { decision_text: text(input.decision_text, 4000), decision_date: date(input.decision_date), notified_date: date(input.notified_date), appeal_deadline: date(input.appeal_deadline) }
    : {}
  const { error } = await admin.from('cases').update({ ...patch, status: input.status, updated_at: new Date().toISOString() }).eq('id', caseId)
  if (error) return { success: false, error: 'تعذر تحديث الدعوى' }
  return finish(admin, caseId)
}

export async function deleteCaseAction(id: string): Promise<Result> {
  const denied = await requirePermission('transactions', 'delete')
  if (denied) return denied
  if (!UUID_RE.test(id)) return { success: false, error: 'الدعوى غير موجودة' }
  const { error } = await createAdminClient().from('cases').delete().eq('id', id) // الجلسات والتذكيرات تُحذف تلقائياً
  if (error) return { success: false, error: 'تعذر حذف الدعوى' }
  refresh()
  return { success: true }
}
