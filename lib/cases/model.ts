/** نموذج الدعاوي — أنواع وخيارات وحساب المدد (مشترك بين الخادم والواجهة) */

export const CASE_TYPES = {
  civil: 'مدنية (بداءة)', personal: 'أحوال شخصية', commercial: 'تجارية', labor: 'عمل',
  criminal: 'جزائية', admin: 'إدارية', execution: 'تنفيذ', other: 'أخرى',
} as const
export const CASE_STAGES = { first: 'أول درجة', appeal: 'استئناف', cassation: 'تمييز', correction: 'تصحيح القرار', execution: 'تنفيذ' } as const
export const CASE_STATUS = {
  active: { label: 'جارية', tone: 'work' }, suspended: { label: 'مستأخرة', tone: 'warn' },
  decided: { label: 'صدر الحكم', tone: 'ok' }, closed: { label: 'مغلقة', tone: 'neutral' },
} as const
export const CLIENT_ROLES = { plaintiff: 'مدعي', defendant: 'مدعى عليه', third: 'شخص ثالث', complainant: 'مشتكي', accused: 'متهم' } as const

export type CaseType = keyof typeof CASE_TYPES
export type CaseStage = keyof typeof CASE_STAGES
export type CaseStatus = keyof typeof CASE_STATUS
export type ClientRole = keyof typeof CLIENT_ROLES

export interface CaseSession {
  id: string
  case_id: string
  session_date: string
  session_time: string | null
  purpose: string | null
  result: string | null
  remind_before: number | null
}

export interface LegalCase {
  id: string
  subject: string
  case_no: string | null
  court: string | null
  case_type: CaseType
  stage: CaseStage
  status: CaseStatus
  client_name: string
  client_role: ClientRole
  opponent_name: string | null
  opponent_lawyer: string | null
  company_id: string | null
  assignee_id: string | null
  owner_id: string | null
  filed_date: string | null
  claim_amount: number | null
  notes: string | null
  decision_text: string | null
  decision_date: string | null
  notified_date: string | null
  appeal_deadline: string | null
  created_at: string
  sessions: CaseSession[]
  company_name?: string | null
  assignee_name?: string | null
}

export interface CaseInput {
  subject: string
  case_no?: string | null
  court?: string | null
  case_type: CaseType
  stage: CaseStage
  client_name: string
  client_role: ClientRole
  opponent_name?: string | null
  opponent_lawyer?: string | null
  company_id?: string | null
  assignee_id?: string | null
  filed_date?: string | null
  claim_amount?: number | null
  notes?: string | null
}

export interface SessionInput { date: string; time?: string | null; purpose?: string | null; remind_before?: number | null }

export interface DecisionInput {
  status: CaseStatus
  decision_text?: string | null
  decision_date?: string | null
  notified_date?: string | null
  appeal_deadline?: string | null
}

export const COURTS = [
  'محكمة بداءة الكرخ', 'محكمة بداءة الرصافة', 'محكمة بداءة الكرادة', 'محكمة البداءة المتخصصة بالدعاوى التجارية',
  'محكمة الأحوال الشخصية في الكرخ', 'محكمة الأحوال الشخصية في الرصافة', 'محكمة استئناف بغداد / الكرخ الاتحادية',
  'محكمة استئناف بغداد / الرصافة الاتحادية', 'محكمة التمييز الاتحادية', 'محكمة العمل', 'محكمة التحقيق', 'محكمة الجنح',
  'محكمة الجنايات', 'محكمة القضاء الإداري', 'محكمة قضاء الموظفين', 'مديرية التنفيذ',
]
export const SESSION_PURPOSES = ['المرافعة الأولى', 'تقديم لائحة', 'تبليغ الخصم', 'سماع الشهود', 'انتخاب خبير', 'مناقشة تقرير الخبير', 'تدقيق', 'النطق بالحكم']

/**
 * مدد الطعن الشائعة (قانون المرافعات المدنية رقم 83 لسنة 1969).
 * اقتراح للحساب فقط: المحامي يختار المدة ويؤكد التاريخ أو يعدّله.
 */
export const APPEAL_TERMS = [
  { days: 7, label: 'تصحيح قرار · 7 أيام' },
  { days: 10, label: 'اعتراض على حكم غيابي · 10 أيام' },
  { days: 10, label: 'تمييز أحوال شخصية · 10 أيام' },
  { days: 15, label: 'استئناف · 15 يوماً' },
  { days: 30, label: 'تمييز · 30 يوماً' },
]

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5)
}
/** يبدأ سريان المدة من اليوم التالي للتبليغ، فآخر يوم = التبليغ + عدد الأيام */
export const deadlineFrom = (notified: string, days: number) => addDays(notified, days)

const byDate = (a: CaseSession, b: CaseSession) =>
  a.session_date.localeCompare(b.session_date) || (a.session_time || '99').localeCompare(b.session_time || '99')

/** الجلسة المفتوحة = أقرب جلسة لم تُسجَّل نتيجتها (قد تكون فائتة تنتظر النتيجة) */
export function openSession(c: Pick<LegalCase, 'sessions'>): CaseSession | null {
  return [...c.sessions].filter(s => !s.result).sort(byDate)[0] || null
}
export const sortedSessions = (c: Pick<LegalCase, 'sessions'>) => [...c.sessions].sort(byDate).reverse()

export type CaseBucket = 'result' | 'today' | 'tomorrow' | 'week' | 'later' | 'none'
export function bucketOf(c: Pick<LegalCase, 'sessions'>, today: string): CaseBucket {
  const s = openSession(c)
  if (!s) return 'none'
  const left = daysBetween(today, s.session_date)
  return left < 0 ? 'result' : left === 0 ? 'today' : left === 1 ? 'tomorrow' : left <= 7 ? 'week' : 'later'
}
export const isOpenCase = (c: Pick<LegalCase, 'status'>) => c.status === 'active' || c.status === 'suspended'
/** مدة طعن ما زالت سارية */
export const pendingAppeal = (c: Pick<LegalCase, 'status' | 'appeal_deadline'>, today: string) =>
  c.status === 'decided' && !!c.appeal_deadline && c.appeal_deadline >= today
