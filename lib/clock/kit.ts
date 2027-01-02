/** أدوات الرسم المشتركة بين أشكال الساعة */
import { clockParts, dateParts } from './time'

export interface Face {
  /** الإطارات بالثانية وهي ساكنة (أثناء اللمس والسحب: كل إطار) */
  fps: number
  frame(time: number, dt: number, now: number): void
  /** الإصبع أو المؤشر فوق الشكل، و null عند خروجه */
  point?(at: { x: number; y: number } | null): void
  /** ضغط مطوّل ثم سحب */
  hold?(dx: number): void
  release?(velocity: number): void
  destroy(): void
}
export type MountFace = (host: HTMLElement) => Face

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export type RGB = [number, number, number]
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB
export const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => lerp(v, b[i], t)) as RGB
export const rgb = (c: RGB, a = 1) => `rgb(${c.map(Math.round).join(' ')} / ${a})`
/** تدرّج ألوان حسب رقم: [القيمة، لون، لون، …] */
export function ramp(rows: [number, ...string[]][]) {
  const stops = rows.map(([at, ...c]) => ({ at, colors: c.map(hex) }))
  return (v: number) => {
    let i = 0
    while (i < stops.length - 2 && v > stops[i + 1].at) i++
    const a = stops[i], b = stops[i + 1], t = clamp((v - a.at) / (b.at - a.at), 0, 1)
    return a.colors.map((c, k) => mix(c, b.colors[k], t))
  }
}

/** نابض: يلحق الهدف بنعومة ويقبل تغييره بأي لحظة */
export class Spring {
  x: number; v = 0
  constructor(private k: number, private c: number, public goal = 0) { this.x = goal }
  set(x: number) { this.x = this.goal = x; this.v = 0 }
  step(dt: number) {
    for (let n = Math.ceil(dt / 8), h = dt / n / 1000; n--;) { this.v += ((this.goal - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h }
    return this.x
  }
}

/** لوحة رسم بحجم المضيف وبدقة الشاشة (يشمل تكبير الموقع 5% على الحاسبة) */
export function addCanvas(host: HTMLElement, maxDpr: number) {
  const el = document.createElement('canvas'), size = { w: 1, h: 1, d: 1 }
  host.prepend(el)
  const fit = () => {
    size.w = host.offsetWidth || 1; size.h = host.offsetHeight || 1
    size.d = Math.min((window.devicePixelRatio || 1) * (host.getBoundingClientRect().height / size.h || 1), maxDpr)
    el.width = Math.round(size.w * size.d); el.height = Math.round(size.h * size.d)
  }
  fit()
  const watch = new ResizeObserver(fit)
  watch.observe(host)
  return { el, size, destroy: () => { watch.disconnect(); el.remove() } }
}

export function canvas2d(host: HTMLElement) {
  const c = addCanvas(host, 2.5), g = c.el.getContext('2d')!
  return { ...c, begin() { const { w, h, d } = c.size; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g } }
}

/** ألوان النص الحالية من tokens.css، وتتبدل مع الوضع النهاري/الليلي */
export function inkColors(host: HTMLElement) {
  const c = { ink: '', hot: '' }
  const read = () => { const s = getComputedStyle(host); c.ink = s.getPropertyValue('--text').trim(); c.hot = s.getPropertyValue('--accent-fill').trim() }
  read()
  const watch = new MutationObserver(read)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return { c, destroy: () => watch.disconnect() }
}

export const TIME_HTML = '<span class="clock-hm" data-hm></span>'
export const DATE_HTML = '<div class="clock-date"><b><span data-day></span> <small data-period></small></b><span data-greg></span><span data-hijri></span></div>'

/** يكتب الوقت والتاريخ داخل الشكل مرة كل دقيقة فقط */
export function labels(host: HTMLElement) {
  const nodes = [...host.querySelectorAll<HTMLElement>('[data-hm],[data-day],[data-period],[data-greg],[data-hijri]')]
  let last = NaN
  return (t: number) => {
    const minute = Math.floor(t / 60000)
    if (minute === last) return false
    last = minute
    const all: Record<string, string> = { ...clockParts(t), ...dateParts(t) }
    for (const n of nodes) n.textContent = all[Object.keys(n.dataset)[0]]
    return true
  }
}
