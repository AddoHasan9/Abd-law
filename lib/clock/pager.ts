/**
 * بطاقة واحدة وأربعة أشكال للساعة، التبديل بالسحب يميناً ويساراً:
 *  - البطاقة تتبع الإصبع، وتكمل بسرعته، ويمكن مسكها وهي تتحرك.
 *  - ضغط مطوّل ثم سحب = اللعب بالشكل نفسه (تدوير الأرض، المشي بالساعات).
 *  - لا يرسم إلا الشكل الظاهر، ويتوقف كل شيء خارج الشاشة أو والتبويب مخفي.
 */
import { reduced, type Face, type MountFace } from './kit'
import { offsetOf, settle, wrap } from './pager-model'
import { mountSky } from './faces/sky'
import { mountDigits } from './faces/digits'
import { mountGlobe } from './faces/globe'
import { mountLiquid } from './faces/liquid'

/** scene = خلفية مرسومة داكنة، فتُكتب فوقها النقاط والتسمية بالأبيض */
export const FACES: { key: string; label: string; scene: boolean; mount: MountFace }[] = [
  { key: 'sky', label: 'سماء بغداد', scene: true, mount: mountSky },
  { key: 'digits', label: 'أرقام حية', scene: false, mount: mountDigits },
  { key: 'globe', label: 'الأرض من الفضاء', scene: true, mount: mountGlobe },
  { key: 'liquid', label: 'أرقام سائلة', scene: false, mount: mountLiquid },
]
const STORE = 'clock-face', N = FACES.length
const HOLD_MS = 320, SLOP = 8

export function startPager(view: HTMLElement, onChange: (index: number) => void) {
  const slides = [...view.querySelectorAll<HTMLElement>('.clock-slide')], hosts = slides.map(s => s.firstElementChild as HTMLElement)
  const dots = [...view.querySelectorAll<HTMLElement>('.clock-dots button')]
  const faces: (Face | undefined)[] = [], drawn: number[] = Array(N).fill(-1e9), calm = reduced()
  let saved: string | null = null
  try { saved = localStorage.getItem(STORE) } catch { /* تخزين غير متاح */ }

  let goal = Math.max(0, FACES.findIndex(f => f.key === saved)), pos = goal, vel = 0 // vel: شكل بالملّي ثانية
  let mode: 'idle' | 'wait' | 'swipe' | 'hold' = 'idle', start = { x: 0, y: 0, pos }, lastX = 0, trail: [number, number][] = []
  let holdTimer: ReturnType<typeof setTimeout> | undefined, raf = 0, prev = 0, seen = true, shown = -1, lastWheel = 0

  const current = () => wrap(Math.round(pos), N)
  const local = (e: PointerEvent) => { const b = view.getBoundingClientRect(), k = view.offsetWidth / b.width; return { x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k, k } }
  const ensure = (i: number) => faces[i] ??= FACES[i].mount(hosts[i])

  const go = (to: number) => {
    goal = to
    try { localStorage.setItem(STORE, FACES[wrap(to, N)].key) } catch { /* تخزين غير متاح */ }
  }
  const layout = () => {
    for (let i = 0; i < N; i++) {
      const o = offsetOf(i, pos, N), on = Math.abs(o) < .999
      slides[i].style.visibility = on ? 'visible' : 'hidden'
      dots[i].style.setProperty('--on', String(Math.max(0, 1 - Math.abs(o))))
      if (!on) continue
      // التالي يدخل من اليسار (اتجاه القراءة)، والمحتوى يتحرك أبطأ من إطاره فيعطي عمقاً
      // ساكن بلا transform: النص يبقى حاداً على الشاشات العادية
      if (Math.abs(o) < 1e-3) { slides[i].style.transform = hosts[i].style.transform = 'none'; continue }
      slides[i].style.transform = `translate3d(${(-o * 100).toFixed(3)}%,0,0)`
      hosts[i].style.transform = `translate3d(${(o * 28).toFixed(3)}%,0,0)`
    }
    const now = current()
    if (now !== shown) { shown = now; view.dataset.scene = String(FACES[now].scene); onChange(now) }
  }

  const loop = (time: number) => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(50, Math.max(1, time - prev))
    if (mode !== 'swipe' && (pos !== goal || vel)) {
      if (calm) { pos = goal; vel = 0 }
      else for (let n = Math.ceil(dt / 8), h = dt / n / 1000, v = vel * 1000; n--;) { v += ((goal - pos) * 190 - v * 27.5) * h; pos += v * h; vel = v / 1000 }
      if (Math.abs(goal - pos) < .0005 && Math.abs(vel) < 1e-5) { pos = goal = wrap(goal, N); vel = 0 }
      layout()
    }
    prev = time
    const busy = mode !== 'idle' || pos !== goal, now = Date.now()
    for (let i = 0; i < N; i++) {
      if (Math.abs(offsetOf(i, pos, N)) >= .999) continue
      const face = ensure(i), gap = time - drawn[i]
      if (gap < (busy ? 0 : calm ? 1000 : 1000 / face.fps - 4)) continue
      face.frame(time, Math.min(50, gap), now); drawn[i] = time
    }
  }
  const run = () => {
    cancelAnimationFrame(raf)
    if (seen && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(loop) }
  }

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button || (e.target as Element).closest('button')) return
    const p = local(e)
    start = { x: p.x, y: p.y, pos }; lastX = p.x; trail = [[e.timeStamp, p.x]]
    // مسكها وهي تتحرك: تتوقف تحت الإصبع فوراً
    mode = Math.abs(goal - pos) > .02 ? 'swipe' : 'wait'
    if (mode === 'swipe') { vel = 0; view.setPointerCapture(e.pointerId); return }
    faces[current()]?.point?.(p)
    holdTimer = setTimeout(() => { if (mode === 'wait') { mode = 'hold'; view.setPointerCapture(e.pointerId); view.dataset.held = '' } }, HOLD_MS)
  }
  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return
    const p = local(e), face = faces[current()]
    if (mode === 'idle') { if (e.pointerType === 'mouse') face?.point?.(p); return }
    trail.push([e.timeStamp, p.x]); while (trail.length > 2 && e.timeStamp - trail[0][0] > 90) trail.shift()
    if (mode === 'wait' && Math.abs(p.x - start.x) > SLOP && Math.abs(p.x - start.x) > Math.abs(p.y - start.y)) {
      mode = 'swipe'; start.x = p.x; clearTimeout(holdTimer); face?.point?.(null); view.setPointerCapture(e.pointerId)
    }
    if (mode === 'swipe') { pos = start.pos + (p.x - start.x) / view.offsetWidth; layout() }
    if (mode === 'hold') { face?.hold?.(p.x - lastX); face?.point?.(p) }
    lastX = p.x
  }
  const up = (e: PointerEvent) => {
    if (!e.isPrimary || mode === 'idle') return
    clearTimeout(holdTimer); delete view.dataset.held
    const a = trail[0], b = trail[trail.length - 1], dt = b[0] - a[0], v = dt > 8 && e.timeStamp - b[0] < 60 ? (b[1] - a[1]) / dt : 0
    if (mode === 'swipe') { vel = v / view.offsetWidth; go(settle(pos, vel, goal)) }
    if (mode === 'hold') faces[current()]?.release?.(v)
    if (e.pointerType !== 'mouse' || e.type === 'pointercancel') faces[current()]?.point?.(null)
    mode = 'idle'
  }
  const leave = () => { if (mode === 'idle') faces.forEach(f => f?.point?.(null)) }
  /** سحب بإصبعين على لوحة اللمس بالحاسبة */
  const wheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    e.preventDefault()
    if (Math.abs(e.deltaX) < 12 || e.timeStamp - lastWheel < 650) return
    lastWheel = e.timeStamp; go(goal + (e.deltaX < 0 ? 1 : -1))
  }

  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run() })
  watch.observe(view)
  document.addEventListener('visibilitychange', run)
  view.addEventListener('pointerdown', down); view.addEventListener('pointermove', move); view.addEventListener('pointerup', up)
  view.addEventListener('pointercancel', up); view.addEventListener('pointerleave', leave); view.addEventListener('wheel', wheel, { passive: false })

  layout(); run()
  // تجهيز الباقي بهدوء حتى لا تتقطع أول سحبة، ولمن لم يبدّل بعد: حركة صغيرة تدله أن البطاقة تُسحب
  const timers = FACES.map((_, i) => setTimeout(() => ensure(i), 900 + i * 250))
  if (!saved && !calm) timers.push(setTimeout(() => { if (mode === 'idle' && pos === goal) vel = .0045 }, 2600))

  return {
    /** أقرب طريق للشكل المطلوب */
    show: (i: number) => go(goal + Math.round(offsetOf(i, goal, N))),
    step: (d: number) => go(goal + d),
    destroy() {
      cancelAnimationFrame(raf); clearTimeout(holdTimer); timers.forEach(clearTimeout); watch.disconnect()
      document.removeEventListener('visibilitychange', run)
      view.removeEventListener('pointerdown', down); view.removeEventListener('pointermove', move); view.removeEventListener('pointerup', up)
      view.removeEventListener('pointercancel', up); view.removeEventListener('pointerleave', leave); view.removeEventListener('wheel', wheel)
      faces.forEach(f => f?.destroy())
    },
  }
}
