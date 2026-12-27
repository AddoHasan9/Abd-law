import { CASE_STAGES, CASE_TYPES, EMPLOYEE_STATUS, type LegalCase } from '@/lib/cases/model'

const fmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const fmtShort = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
export const dayLabel = (iso: string) => fmtShort.format(new Date(`${iso}T00:00:00Z`))
export const fullDate = (iso: string) => fmt.format(new Date(`${iso}T00:00:00Z`))

export function time12(t?: string | null): string {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`
}

/** عدد 3 فأكثر: «5 أيام» / «15 يوماً» */
const daysCount = (n: number) => (n <= 10 ? `${n} أيام` : `${n} يوماً`)

export function appealLeft(n: number): string {
  return n === 0 ? 'آخر يوم للطعن' : n === 1 ? 'باقي يوم واحد للطعن' : n === 2 ? 'باقي يومان للطعن' : `باقي ${daysCount(n)} للطعن`
}

export function leftLabel(n: number): string {
  if (n === 0) return 'اليوم'
  if (n === 1) return 'غداً'
  if (n === 2) return 'بعد غد'
  if (n === -1) return 'كانت أمس'
  if (n === -2) return 'فاتت قبل يومين'
  return n < 0 ? `فاتت قبل ${daysCount(-n)}` : `بعد ${daysCount(n)}`
}
export const fmtNumber = (n: number) => Number(n).toLocaleString('en-US')
export const fmtCurrency = (n: number) => `${fmtNumber(n)} د.ع`

/** بيانات الدعوى كقائمة (اسم الحقل، قيمته) — مشتركة بين ملف الدعوى وورقة الطباعة؛ الفارغ لا يظهر */
export function caseFacts(c: LegalCase): [string, string][] {
  return ([
    ['نوع الشكوى', c.complaints.join('، ')],
    ['صفة الموظف', c.employee_status && EMPLOYEE_STATUS[c.employee_status]], ['الوظيفة', c.job_title],
    ['المباشرة', c.work_start && fullDate(c.work_start)], ['ترك العمل', c.work_end && fullDate(c.work_end)],
    ['آخر راتب', c.last_salary != null && fmtCurrency(c.last_salary)], ['الهاتف', c.opponent_phone],
    ['المحكمة', c.court], ['رقم الدعوى', c.case_no], ['النوع', CASE_TYPES[c.case_type]], ['المرحلة', CASE_STAGES[c.stage]],
    ['وكيل الخصم', c.opponent_lawyer], ['المحامي المسؤول', c.assignee_name], ['تاريخ الإقامة', c.filed_date && fullDate(c.filed_date)],
  ] as [string, string | null | false][]).filter((f): f is [string, string] => !!f[1])
}
