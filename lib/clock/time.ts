/** وقت بغداد (UTC+3 ثابت بلا توقيت صيفي)، التاريخان، وموقع الشمس. حساب محلي بلا أي طلب للخادم */
export const HOUR = 3600e3, DAY = 24 * HOUR
const TZ = 3 * HOUR
export const RAD = Math.PI / 180
export const BAGHDAD = { lat: 33.31 * RAD, lon: 44.36 * RAD }

const fmt = (locale: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Baghdad', ...o })
const date: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }
const dayFmt = fmt('ar-IQ-u-nu-latn', { weekday: 'long' })
const gregFmt = fmt('ar-IQ-u-nu-latn', date)
const hijriFmt = fmt('ar-IQ-u-ca-islamic-umalqura-nu-latn', date)

const pad = (n: number) => String(n).padStart(2, '0')
/** ما مضى من يوم بغداد بالملّي ثانية */
export const dayMs = (t: number) => (((t + TZ) % DAY) + DAY) % DAY

export function clockParts(t: number) {
  const s = Math.floor(dayMs(t) / 1000), h = Math.floor(s / 3600)
  return { hm: `${pad(h % 12 || 12)}:${pad(Math.floor(s / 60) % 60)}`, sec: pad(s % 60), period: h < 12 ? 'صباحاً' : 'مساءً' }
}

export const dateParts = (t: number) => ({
  day: dayFmt.format(t), greg: gregFmt.format(t), hijri: `${hijriFmt.format(t).replace(/\s*هـ$/, '')} هـ`,
})

/** ساعة عشرية (7.1) إلى «07:06» */
export const hourText = (h: number) => { const m = Math.round(h * 60); return `${pad(Math.floor(m / 60) % 12 || 12)}:${pad(m % 60)}` }

/** أيام منذ 2000، وميل الشمس ومطلعها المستقيم (معادلات الروزنامة الفلكية المختصرة، دقتها نحو دقيقة) */
function solar(t: number) {
  const n = t / DAY + 2440587.5 - 2451545, g = (357.528 + .9856003 * n) * RAD, mean = 280.46 + .9856474 * n
  const l = (mean + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD
  return { n, mean, dec: Math.asin(Math.sin(e) * Math.sin(l)), ra: Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) }
}

/** الشروق والغروب بساعة بغداد، وارتفاع الشمس الآن بالدرجات */
export function sunAt(t: number) {
  const { lat, lon } = BAGHDAD, { mean, dec, ra } = solar(t)
  const eq = ((((mean - ra / RAD) % 360) + 540) % 360) - 180
  const noon = 15 - lon / RAD / 15 - eq / 15
  const half = Math.acos((Math.sin(-.833 * RAD) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec))) / RAD / 15
  const h = dayMs(t) / HOUR, ha = (h - noon) * 15 * RAD
  return { h, rise: noon - half, set: noon + half, alt: Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) / RAD }
}

/** النقطة التي تتعامد عليها الشمس فوق الأرض */
export function subsolar(t: number) {
  const { n, dec, ra } = solar(t)
  return { lat: dec, lon: ra - (280.46062 + 360.98564737 * n) * RAD }
}

/** طور القمر: 0 محاق، 0.5 بدر */
export const moonPhase = (t: number) => ((((t / DAY + 2440587.5 - 2451550.1) / 29.530588853) % 1) + 1) % 1
