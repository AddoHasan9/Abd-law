/** قراءة الموافقات ومزامنة تذكيرها — للخادم فقط، تُستدعى بعد فحص الصلاحية */
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/auth/require-permission'
import { baghdadNow } from '@/lib/push/time'
import { addDays } from '@/lib/cases/model'
import { reminderFor, type Clearance } from './model'

export const CLEARANCE_COLUMNS = 'company_id, required, authority, receipt_date, letter_date, letter_no, last_check, approved_date, notes'
type Admin = ReturnType<typeof createAdminClient>

export interface ClearanceRow {
  company_id: string
  name: string
  activity: string | null
  /** تاريخ الشهادة، أو بدء مسار الوديعة إن لم يُكتب تاريخها */
  cert_date: string | null
  released: boolean
  clearance: Clearance | null
}

/**
 * الشركات التي يخصها موضوع الموافقة: المسجَّل لها جواب، وشركات المكتب التي لم تُطلق وديعتها بعد.
 * استعلامان خفيفان، والشركات بصلاحيات المستخدم نفسه.
 */
export async function listClearanceRows(): Promise<ClearanceRow[]> {
  if (await requirePermission('companies', 'view')) return []
  const client = await createClient()
  const [{ data: companies }, { data: rows }] = await Promise.all([
    client.from('companies').select('id, name, activity, cert_date, external, status, deposit_released, deposits(started_at)').order('created_at', { ascending: false }),
    createAdminClient().from('company_clearances').select(CLEARANCE_COLUMNS),
  ])
  const byCompany = new Map((rows || []).map(r => [r.company_id as string, r as Clearance]))
  type Row = { id: string; name: string; activity: string | null; cert_date: string | null; external: boolean | null; status: string | null; deposit_released: boolean | null; deposits: { started_at: string }[] | { started_at: string } | null }
  return ((companies || []) as unknown as Row[]).flatMap(c => {
    const clearance = byCompany.get(c.id) || null
    const released = Boolean(c.deposit_released) || c.status === 'established'
    if (!clearance && (c.external || released)) return []
    const dep = Array.isArray(c.deposits) ? c.deposits[0] : c.deposits
    return [{ company_id: c.id, name: c.name, activity: c.activity, cert_date: c.cert_date || dep?.started_at || null, released, clearance }]
  })
}

export async function readClearanceRow(admin: Admin, companyId: string): Promise<ClearanceRow | null> {
  const [{ data: c }, { data: clearance }, { data: dep }] = await Promise.all([
    admin.from('companies').select('id, name, activity, cert_date, status, deposit_released').eq('id', companyId).maybeSingle(),
    admin.from('company_clearances').select(CLEARANCE_COLUMNS).eq('company_id', companyId).maybeSingle(),
    admin.from('deposits').select('started_at').eq('company_id', companyId).order('started_at').limit(1).maybeSingle(),
  ])
  if (!c) return null
  return {
    company_id: c.id, name: c.name, activity: c.activity, cert_date: c.cert_date || dep?.started_at || null,
    released: Boolean(c.deposit_released) || c.status === 'established', clearance: (clearance as Clearance) || null,
  }
}

/**
 * يجعل تذكير الشركة مطابقاً لمرحلتها: يُنشأ أو يُحدَّث أو يُحذف.
 * يُستدعى بعد كل تغيير في الموافقة، وبعد صدور الشهادة أو بدء مسار الوديعة.
 */
export async function syncClearanceReminder(admin: Admin, companyId: string): Promise<void> {
  const row = await readClearanceRow(admin, companyId)
  if (!row?.clearance) return
  const today = baghdadNow().date
  const want = reminderFor(row.clearance, row.cert_date, row.name, today)
  const [{ data: old }, { data: meta }, { data: tx }] = await Promise.all([
    admin.from('reminders').select('id, title, due_date').eq('clearance_id', companyId).maybeSingle(),
    admin.from('company_clearances').select('created_by').eq('company_id', companyId).maybeSingle(),
    admin.from('transactions').select('lawyer_id').eq('company_id', companyId).in('type', ['tasis', 'formation']).not('lawyer_id', 'is', null).limit(1).maybeSingle(),
  ])
  if (!want) {
    if (old) await admin.from('reminders').delete().eq('id', old.id)
    return
  }
  // أُرسل تنبيه اليوم لنفس الخطوة وانتقل إلى غد: لا نرجعه (حتى لا يتكرر التنبيه بنفس اليوم)
  if (old && old.title === want.title && want.due === today && old.due_date === addDays(today, 1)) want.due = old.due_date
  const base = {
    title: want.title, notes: want.notes, due_date: want.due, due_time: '09:00', repeat: 'daily', priority: 'high',
    company_id: companyId, clearance_id: companyId, owner_id: meta?.created_by || null, assignee_id: tx?.lawyer_id || meta?.created_by || null,
    is_completed: false, is_archived: false, alert_sent: false,
  }
  const { error } = old
    ? await admin.from('reminders').update(base).eq('id', old.id)
    : await admin.from('reminders').insert(base)
  if (error) console.error('syncClearanceReminder:', error.message)
}
