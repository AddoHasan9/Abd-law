import { createAdminClient } from '@/lib/supabase/server'
import { baghdadDay } from '@/lib/date'
import { formatMoney, txType } from '@/lib/constants'
import { getWorkflowStatusConfig } from '@/lib/workflow-status'
import { caseTitle, openSession, type LegalCase } from '@/lib/cases/model'
import { describe, stageOf, type Clearance } from '@/lib/clearance/model'
import type { RecordCard, RecordKind, RecordRef } from './model'

const ID_LABELS: Record<string, string> = { chamber_id: 'هوية الغرفة التجارية', tax_id: 'هوية ضريبية', planning_id: 'هوية التخطيط', importer_id: 'هوية مستورد' }
const TAX_STATUS: Record<string, string> = { in_progress: 'قيد المتابعة', auditing: 'قيد التدقيق', assessed: 'صدر التقدير', tax_cleared: 'صدرت براءة الذمة' }
const LLC_TYPES = new Set(['capital-up', 'share-sale', 'certify', 'mgr-renew', 'activity', 'relocation', 'final-acc'])

type Draft = { section: string; name?: string | null; facts: (string | null | undefined | false)[]; url: string; kind?: RecordKind }
type Named = { name: string } | null
const nameOf = (c: unknown) => (c as Named)?.name || null

/** أهم تفاصيل المعاملة كما هي الآن في القاعدة. null = غير موجودة */
export async function describeRecord({ kind, id }: RecordRef): Promise<RecordCard | null> {
  const draft = await READ[kind](createAdminClient(), id)
  if (!draft) return null
  return { kind: draft.kind || kind, id, section: draft.section, name: draft.name || 'بلا اسم', url: draft.url, facts: draft.facts.filter((f): f is string => !!f).map(f => f.trim().slice(0, 160)).slice(0, 4) }
}

type Admin = ReturnType<typeof createAdminClient>
const READ: Record<RecordKind, (admin: Admin, id: string) => Promise<Draft | null>> = {
  async case(admin, id) {
    const { data } = await admin.from('cases').select('case_type, opponent_name, subject, court, case_no, client_name, sessions:case_sessions(session_date, session_time, result)').eq('id', id).maybeSingle()
    if (!data) return null
    const c = data as unknown as LegalCase, next = openSession(c), name = caseTitle(c)
    return { section: 'دعوى', name, url: `/cases?c=${id}`, facts: [name !== c.subject && c.subject, c.court, next && `الجلسة ${next.session_date}${next.session_time ? ` · ${next.session_time.slice(0, 5)}` : ''}`, c.case_no && `رقم الدعوى ${c.case_no}`] }
  },
  async formation(admin, id) {
    const { data } = await admin.from('companies').select('name, capital, lacks, workflow_steps(label, state, step_order)').eq('id', id).maybeSingle()
    if (!data) return null
    const now = ((data.workflow_steps || []) as { label: string; state: string; step_order: number }[]).sort((a, b) => a.step_order - b.step_order).find(s => s.state !== 'done')
    return { section: 'تأسيس شركة', name: data.name, url: `/commercial/companies?id=${id}`, facts: [now && `الخطوة الآن: ${now.label}`, data.capital ? `رأس المال ${formatMoney(data.capital)}` : null, data.lacks && `النواقص: ${data.lacks}`] }
  },
  async llc(admin, id) { return tx(admin, id) },
  async tx(admin, id) { return tx(admin, id) },
  async id(admin, id) {
    const { data } = await admin.from('company_ids').select('id_type, id_number, expiry_date, status, notes, company_name, companies(name)').eq('id', id).maybeSingle()
    if (!data) return tx(admin, id)
    return { section: ID_LABELS[data.id_type] || 'هوية', name: nameOf(data.companies) || data.company_name, url: `/commercial/ids?open=${id}`, facts: [data.status === 'done' ? 'صادرة' : 'قيد الإصدار', data.id_number && `الرقم ${data.id_number}`, data.expiry_date && `تنتهي ${data.expiry_date}`, data.notes] }
  },
  async tax(admin, id) {
    const { data } = await admin.from('tax_assessments').select('year, status, tax_branch, notes, companies(name)').eq('id', id).maybeSingle()
    if (!data) return tx(admin, id)
    return { section: 'تحاسب ضريبي', name: nameOf(data.companies), url: `/commercial/tax-assessment?open=${id}`, facts: [`سنة ${data.year}`, TAX_STATUS[data.status], data.tax_branch, data.notes] }
  },
  /** معرّف الشركة */
  async deposit(admin, id) {
    const { data } = await admin.from('companies').select('name, cert_date, deposits(deposit_stages(label, state, stage_order))').eq('id', id).maybeSingle()
    if (!data) return null
    const stages = ((data.deposits || []) as { deposit_stages: { label: string; state: string; stage_order: number }[] }[]).flatMap(d => d.deposit_stages || []).sort((a, b) => a.stage_order - b.stage_order)
    const now = stages.find(s => s.state !== 'done')
    return { section: 'إطلاق الوديعة', name: data.name, url: `/commercial/deposits?company=${id}`, facts: [now && `المحطة الآن: ${now.label}`, stages.length > 0 && `أُنجز ${stages.filter(s => s.state === 'done').length} من ${stages.length}`, data.cert_date && `الشهادة ${data.cert_date}`] }
  },
  /** معرّف الشركة */
  async clearance(admin, id) {
    const { data } = await admin.from('companies').select('name, cert_date, company_clearances(required, authority, receipt_date, letter_date, letter_no, last_check, approved_date, notes)').eq('id', id).maybeSingle()
    if (!data) return null
    const raw = data.company_clearances as unknown, c = (Array.isArray(raw) ? raw[0] : raw) as Clearance | null, today = baghdadDay()
    const now = describe(c, stageOf(c, data.cert_date, today), today)
    return { section: 'موافقة الداخلية', name: data.name, url: `/commercial/clearances?c=${id}`, facts: [now.title, now.text] }
  },
  /** معرّف الشركة */
  async fs(admin, id) {
    const { data } = await admin.from('companies').select('name, financial_statements(year, date_submitted_tax, date_submitted_registrar)').eq('id', id).maybeSingle()
    if (!data) return null
    const last = ((data.financial_statements || []) as { year: number; date_submitted_tax: string | null; date_submitted_registrar: string | null }[]).sort((a, b) => b.year - a.year)[0]
    return { section: 'حسابات ختامية', name: data.name, url: `/commercial/companies/${id}`, facts: last ? [`سنة ${last.year}`, last.date_submitted_tax ? 'سُلّمت للضريبة' : 'لم تُسلَّم للضريبة', last.date_submitted_registrar ? 'سُلّمت للمسجل' : 'لم تُسلَّم للمسجل'] : [] }
  },
  async task(admin, id) {
    const { data } = await admin.from('tasks').select('title, agency, task_date, task_time, company_name, companies(name)').eq('id', id).eq('is_private', false).maybeSingle()
    if (!data) return null
    return { section: 'مهمة', name: data.title, url: `/tasks?t=${id}`, facts: [data.agency, data.task_date && `الموعد ${data.task_date}${data.task_time ? ` · ${String(data.task_time).slice(0, 5)}` : ''}`, nameOf(data.companies) || data.company_name] }
  },
}

async function tx(admin: Admin, id: string): Promise<Draft | null> {
  const { data } = await admin.from('transactions').select('type, status, lacks, description, company_id, companies(name)').eq('id', id).maybeSingle()
  if (!data) return null
  if (['tasis', 'formation'].includes(data.type) && data.company_id) return { ...(await READ.formation(admin, data.company_id))!, kind: 'formation' }
  const label = txType(data.type).label, llc = LLC_TYPES.has(data.type)
  return {
    kind: llc ? 'llc' : 'tx', section: label === '—' ? 'معاملة تجارية' : label, name: nameOf(data.companies),
    url: llc ? `/commercial/llc?open=${id}` : `/commercial?open=${id}`,
    facts: [getWorkflowStatusConfig(data.status).label, data.lacks && `النواقص: ${data.lacks}`, data.description],
  }
}

/** ما يمكن ربط التنبيه به من «مساحتي» والجرس: آخر الدعاوي والمعاملات، أو بحث بالاسم */
export async function findRecords(query: string): Promise<(RecordRef & { section: string; name: string })[]> {
  const admin = createAdminClient(), q = query.replace(/[%,()\\]/g, ' ').trim().slice(0, 60)
  const cases = admin.from('cases').select('id, case_type, opponent_name, subject').in('status', ['active', 'suspended']).order('created_at', { ascending: false }).limit(q ? 8 : 4)
  const txs = admin.from('transactions').select('id, type, company_id, companies!inner(name)').order('created_at', { ascending: false }).limit(q ? 12 : 6)
  const [c, t] = await Promise.all([
    q ? cases.or(`opponent_name.ilike.%${q}%,subject.ilike.%${q}%,client_name.ilike.%${q}%`) : cases,
    q ? txs.ilike('companies.name', `%${q}%`) : txs,
  ])
  return [
    ...(c.data || []).map(x => ({ kind: 'case' as const, id: x.id as string, section: 'دعوى', name: caseTitle(x as unknown as LegalCase) })),
    ...(t.data || []).map(x => {
      const formation = ['tasis', 'formation'].includes(x.type) && x.company_id, label = txType(x.type)
      const kind: RecordKind = formation ? 'formation' : label.identity ? 'id' : x.type.startsWith('tax-') ? 'tax' : LLC_TYPES.has(x.type) ? 'llc' : 'tx'
      return { kind, id: (formation ? x.company_id : x.id) as string, section: label.label === '—' ? 'معاملة تجارية' : label.label, name: nameOf(x.companies) || 'بلا اسم' }
    }),
  ]
}
