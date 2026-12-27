/**
 * موافقة الداخلية / الأمن الوطني — المنطق المشترك بين الخادم والواجهة.
 * المسار: شهادة التأسيس ← وصل الأدلة الجنائية ← كتاب المسجل إلى الجهة ← (30–40 يوماً) ← الموافقة ← تصديق الأوراق.
 */
import { addDays, daysBetween } from '@/lib/cases/model'

export const AUTHORITIES = { interior: 'وزارة الداخلية', security: 'الأمن الوطني', both: 'الداخلية والأمن الوطني' } as const
export type Authority = keyof typeof AUTHORITIES

export const WAIT_MIN = 30
export const WAIT_MAX = 40
/** بعد «راجعت وما وصلت» يعود التذكير بعد هذه الأيام */
export const RECHECK_DAYS = 3

export interface Clearance {
  company_id: string
  required: boolean
  authority: Authority | null
  receipt_date: string | null
  letter_date: string | null
  letter_no: string | null
  last_check: string | null
  approved_date: string | null
  notes: string | null
}

/**
 * unknown: لم يُحدَّد · none: لا تحتاج · cert: بانتظار الشهادة · receipt: الوصل مطلوب الآن · letter: الكتاب مطلوب الآن
 * waiting: ضمن أول 30 يوماً · check: بين 30 و40 (راجع المسجل) · late: تجاوزت 40 · approved: وصلت الموافقة
 */
export type ClearanceStage = 'unknown' | 'none' | 'cert' | 'receipt' | 'letter' | 'waiting' | 'check' | 'late' | 'approved'

export function stageOf(c: Clearance | null | undefined, certDate: string | null | undefined, today: string): ClearanceStage {
  if (!c) return 'unknown'
  if (!c.required) return 'none'
  if (c.approved_date) return 'approved'
  if (c.letter_date) {
    const n = daysBetween(c.letter_date, today)
    return n > WAIT_MAX ? 'late' : n >= WAIT_MIN ? 'check' : 'waiting'
  }
  if (c.receipt_date) return 'letter'
  return certDate ? 'receipt' : 'cert'
}

/** مرحلة تحتاج حركة من المكتب الآن */
export const needsAction = (s: ClearanceStage) => s === 'receipt' || s === 'letter' || s === 'check' || s === 'late'
export const isOpenClearance = (s: ClearanceStage) => needsAction(s) || s === 'waiting' || s === 'cert'

export const STAGE_ORDER: ClearanceStage[] = ['late', 'check', 'receipt', 'letter', 'waiting', 'cert', 'unknown', 'approved', 'none']

const dayWord = (n: number) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوماً`)
export const authorityLabel = (c: Pick<Clearance, 'authority'> | null | undefined) => (c?.authority ? AUTHORITIES[c.authority] : 'الداخلية أو الأمن الوطني')

/** ما المطلوب الآن: عنوان قصير وشرح بسطر */
export function describe(c: Clearance | null | undefined, stage: ClearanceStage, today: string): { title: string; text: string; tone: 'bad' | 'warn' | 'work' | 'ok' | 'gray' } {
  const to = authorityLabel(c)
  const day = c?.letter_date ? daysBetween(c.letter_date, today) : 0
  switch (stage) {
    case 'unknown': return { title: 'حدد: بيها داخلية لو لا؟', text: 'جاوب حتى لا تتأخر الشركة إذا كان نشاطها يحتاج موافقة.', tone: 'warn' }
    case 'none': return { title: 'ما تحتاج موافقة', text: 'النشاط لا يحتاج كتاباً إلى الداخلية أو الأمن الوطني.', tone: 'gray' }
    case 'cert': return { title: 'بيها داخلية', text: 'أول ما تصدر شهادة التأسيس، اعمل وصل الأدلة الجنائية باسم الشخص والشركة.', tone: 'work' }
    case 'receipt': return { title: 'اعمل وصل الأدلة الجنائية', text: 'باسم الشخص والشركة، وخذه وياك إلى إطلاق الوديعة.', tone: 'bad' }
    case 'letter': return { title: `اطلب الكتاب إلى ${to}`, text: 'سلّم الوصل للموظف عند إطلاق الوديعة حتى يعمل الكتاب.', tone: 'bad' }
    case 'waiting': return { title: `بانتظار موافقة ${to}`, text: `مضى ${day === 0 ? 'أقل من يوم' : dayWord(day)}. راجع مسجل الشركات بعد ${dayWord(WAIT_MIN - day)}.`, tone: 'work' }
    case 'check': return { title: 'راجع مسجل الشركات', text: `مضى ${dayWord(day)} على الكتاب، والموافقة تصل عادة خلال ${WAIT_MIN} إلى ${WAIT_MAX} يوماً.`, tone: 'warn' }
    case 'late': return { title: 'الموافقة متأخرة', text: `مضى ${dayWord(day)} على الكتاب، أكثر من ${WAIT_MAX} يوماً. راجع مسجل الشركات.`, tone: 'bad' }
    case 'approved': return { title: 'وصلت الموافقة', text: 'تكدر تصدّق أوراق الشركة.', tone: 'ok' }
  }
}

/**
 * تذكير واحد لكل شركة يتكرر يومياً 9:00 صباحاً حتى تُسجَّل الخطوة.
 * null = لا شيء مطلوب الآن (لا تحتاج، أو وصلت، أو قبل الشهادة).
 */
export function reminderFor(c: Clearance, certDate: string | null, company: string, today: string): { due: string; title: string; notes: string } | null {
  const later = (d: string) => (d > today ? d : today)
  const stage = stageOf(c, certDate, today)
  if (stage === 'receipt') {
    return { due: later(certDate!), title: `وصل الأدلة الجنائية: ${company}`, notes: `🛡️ هاي الشركة بيها داخلية.\nاعمل الوصل باسم الشخص والشركة، وخذه وياك إلى إطلاق الوديعة.` }
  }
  if (stage === 'letter') {
    return { due: later(addDays(c.receipt_date!, 1)), title: `كتاب ${authorityLabel(c)}: ${company}`, notes: '🛡️ الوصل جاهز.\nخلّي موظف إطلاق الوديعة يعمل الكتاب، وسجّل تاريخه بالنظام.' }
  }
  if (c.letter_date && !c.approved_date && c.required) {
    const first = addDays(c.letter_date, WAIT_MIN)
    const next = c.last_check ? addDays(c.last_check, RECHECK_DAYS) : first
    return {
      due: later(next > first ? next : first),
      title: `راجع المسجل عن موافقة: ${company}`,
      notes: `🛡️ الكتاب إلى ${authorityLabel(c)} بتاريخ ${c.letter_date}.\nالمدة القصوى المعتادة تنتهي ${addDays(c.letter_date, WAIT_MAX)}.`,
    }
  }
  return null
}

/** نشاطات ذكرها المكتب أنها تروح للداخلية أو الأمن الوطني — للتنبيه فقط، والقرار للمستخدم */
const HINTS: [RegExp, string][] = [
  [/برمج|سوفت ?وير|تطبيقات|تقنية المعلومات|تكنولوجيا/, 'البرمجة'],
  [/[إا]لكترون/, 'الإلكترونيات'],
  [/[إا]ذاع|تلفز|فضائي|بث/, 'الإذاعة والبث'],
  [/[إا]علام|صحاف/, 'الإعلام'],
]
export function activityHint(...texts: (string | null | undefined)[]): string | null {
  const t = texts.filter(Boolean).join(' ')
  return HINTS.find(([re]) => re.test(t))?.[1] || null
}
