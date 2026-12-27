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
export const fmtCurrency = (n: number) => `${Number(n).toLocaleString('en-US')} د.ع`
