/** سماء بغداد: أفق المدينة على دجلة، والشمس والقمر في موقعهما الحقيقي. ضغط مطوّل ثم سحب = المشي بساعات اليوم */
import { HOUR, hourText, moonPhase, sunAt } from '../time'
import { canvas2d, clamp, DATE_HTML, labels, lerp, mix, ramp, reduced, rgb, Spring, TIME_HTML, type MountFace, type RGB } from '../kit'

// حسب ارتفاع الشمس بالدرجات: أعلى السماء، وسطها، الأفق
const skyAt = ramp([
  [-18, '#050914', '#0B1430', '#1B2547'], [-8, '#0E1740', '#2C2F68', '#7A4B77'], [-1, '#1F3A78', '#8A5F8E', '#F09A6A'],
  [6, '#2F6DB5', '#86AFD2', '#F7CF9E'], [22, '#1E6FC4', '#5FA8E3', '#BFE0F2'], [60, '#1764BD', '#4B9AE0', '#A9D6F2'],
])
const NIGHT: RGB = [10, 16, 36], WHITE: RGB = [255, 255, 255]

// توزيع ثابت للنجوم والمباني والشبابيك (نفس الشكل بكل فتحة)
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const STARS = Array.from({ length: 90 }, () => [rnd(), rnd() * .9, rnd() * 1.1 + .4, rnd() * 6])
const RANDOM = Array.from({ length: 60 }, rnd)
const CLOUDS = [[.15, .24, 1], [.62, .14, .75], [.9, .34, .6]]
const TOWERS = [[.02, .6, 1.25], [.1, .5, .85], [.24, .55, 1.5], [.31, .7, 1], [.72, .6, 1.15], [.8, .5, 1.7], [.87, .75, .95]]
const FRONDS = [[-.44, -.02, .3], [-.4, -.22, .1], [-.26, -.36, -.12], [-.08, -.44, -.3], [.1, -.44, -.28], [.28, -.35, -.1], [.41, -.2, .12], [.44, 0, .32], [-.24, .06, .36], [.24, .07, .36]]

function palm(g: CanvasRenderingContext2D, px: number, y: number, h: number, sway: number) {
  const tx = px + sway, ty = y - h
  g.lineWidth = h * .07
  g.beginPath(); g.moveTo(px, y); g.quadraticCurveTo(px + h * .05, y - h * .5, tx, ty); g.stroke()
  for (const [dx, dy, tip] of FRONDS) {
    const ex = tx + dx * h + sway * .6, ey = ty + tip * h * .8, mx = tx + dx * h * .62, my = ty + dy * h
    g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mx, my - h * .05, ex, ey); g.quadraticCurveTo(mx, my + h * .1, tx, ty + h * .03); g.fill()
  }
  g.beginPath(); g.arc(tx, ty, h * .06, 0, 7); g.fill()
}

function city(g: CanvasRenderingContext2D, w: number, y: number, u: number, near: string, far: string, lit: number, time: number) {
  g.fillStyle = far
  for (let i = 0, x = 0; x < w; i++) { const b = u * (.5 + RANDOM[i % 60] * .7), h = u * (.35 + RANDOM[(i * 7) % 60] * .95); g.fillRect(x, y - h, b + 1, h); x += b }
  g.strokeStyle = near; g.lineCap = 'round'
  TOWERS.forEach(([p, b, h], k) => {
    g.fillStyle = near; g.fillRect(w * p, y - u * h, u * b, u * h)
    if (lit < .02) return
    g.fillStyle = rgb([255, 214, 140], lit * .85)
    for (let r = 0; r < h * 5 - 1; r++) for (let c = 0; c < 3; c++)
      if (RANDOM[(k * 13 + r * 5 + c * 3) % 60] > .45) g.fillRect(w * p + u * b * (.18 + c * .26), y - u * h + u * (.12 + r * .2), u * .07, u * .09)
  })
  // القبة والمنارتان
  g.fillStyle = near
  const m = w * .53, d = u * .62
  g.fillRect(m - d * 1.35, y - u * .62, d * 2.7, u * .62)
  g.beginPath(); g.moveTo(m - d * .82, y - u * .6)
  g.bezierCurveTo(m - d * 1.25, y - u * 1.15, m - d * .5, y - u * 1.5, m, y - u * 1.82)
  g.bezierCurveTo(m + d * .5, y - u * 1.5, m + d * 1.25, y - u * 1.15, m + d * .82, y - u * .6); g.fill()
  g.fillRect(m - 1, y - u * 2.02, 2, u * .25)
  for (const s of [-1, 1]) {
    const q = m + s * d * 1.75, t = u * .17
    g.fillRect(q - t / 2, y - u * 2, t, u * 2); g.fillRect(q - t, y - u * 1.62, t * 2, u * .09)
    g.beginPath(); g.moveTo(q - t * .6, y - u * 2); g.quadraticCurveTo(q - t * .7, y - u * 2.2, q, y - u * 2.42); g.quadraticCurveTo(q + t * .7, y - u * 2.2, q + t * .6, y - u * 2); g.fill()
  }
  const sway = Math.sin(time / 1400) * u * .05
  palm(g, w * .17, y, u * 1.5, sway + u * .08); palm(g, w * .205, y, u * 1.1, sway); palm(g, w * .69, y, u * 1.3, sway - u * .06); palm(g, w * .965, y, u * 1.6, sway)
}

export const mountSky: MountFace = host => {
  host.innerHTML = `<div class="clock-sun"><span data-rise></span><span data-set></span></div><div class="clock-low">${TIME_HTML}${DATE_HTML}</div>`
  const canvas = canvas2d(host), write = labels(host), calm = reduced()
  const rise = host.querySelector<HTMLElement>('[data-rise]')!, set = host.querySelector<HTMLElement>('[data-set]')!
  const travel = new Spring(70, 16.7)
  let held = false, back: ReturnType<typeof setTimeout> | undefined

  return {
    fps: 30,
    hold(dx) { held = true; clearTimeout(back); travel.set(travel.x - dx / canvas.size.w * 22 * HOUR) },
    release() { held = false; back = setTimeout(() => { travel.goal = 0 }, 900) },
    destroy() { clearTimeout(back); canvas.destroy(); host.replaceChildren() },
    frame(time, dt, now) {
      const t = now + (held ? travel.x : travel.step(dt)), g = canvas.begin(), { w, h } = canvas.size
      const s = sunAt(t), sky = skyAt(s.alt), hz = h * .57, night = clamp((-s.alt - 4) / 10, 0, 1), u = Math.min(w * .085, h * .13)
      if (calm) time = 0

      let f = g.createLinearGradient(0, 0, 0, hz)
      f.addColorStop(0, rgb(sky[0])); f.addColorStop(.6, rgb(sky[1])); f.addColorStop(1, rgb(sky[2]))
      g.fillStyle = f; g.fillRect(0, 0, w, hz + 1)
      if (night > 0) for (const [x, y, r, p] of STARS) {
        g.fillStyle = rgb(WHITE, night * (.45 + .45 * Math.sin(time / 900 + p)))
        g.beginPath(); g.arc(x * w, y * hz, r, 0, 7); g.fill()
      }

      // المسار من اليمين (شروق) إلى اليسار (غروب)
      const day = s.h >= s.rise && s.h <= s.set, len = s.set - s.rise
      const at = day ? (s.h - s.rise) / len : ((s.h - s.set + 24) % 24) / (24 - len)
      const X = (p: number) => w * (.9 - .8 * p), Y = (p: number) => hz + 4 - Math.sin(p * Math.PI) * hz * .72
      g.setLineDash([1, 6]); g.lineCap = 'round'; g.lineWidth = 1.6; g.strokeStyle = rgb(WHITE, .4)
      g.beginPath(); g.moveTo(X(0), Y(0)); for (let p = .025; p <= 1.001; p += .025) g.lineTo(X(p), Y(p)); g.stroke(); g.setLineDash([])

      const ox = X(at), oy = Y(at), r = Math.min(w * .045, 20), warm = clamp(1 - s.alt / 25, 0, 1)
      const glow = day ? mix([255, 246, 205], [255, 170, 95], warm) : [210, 222, 255] as RGB, reach = r * (day ? 6 : 4.5)
      f = g.createRadialGradient(ox, oy, r * .5, ox, oy, reach)
      f.addColorStop(0, rgb(glow, day ? .75 : .35)); f.addColorStop(1, rgb(glow, 0)); g.fillStyle = f; g.fillRect(0, 0, w, hz)
      if (day) { g.fillStyle = rgb(mix([255, 250, 225], [255, 196, 120], warm)); g.beginPath(); g.arc(ox, oy, r, 0, 7); g.fill() }
      else {
        const phase = moonPhase(t), k = Math.cos(phase * 2 * Math.PI), waxing = phase < .5, m = r * .85
        g.fillStyle = rgb(WHITE, .13); g.beginPath(); g.arc(ox, oy, m, 0, 7); g.fill()
        g.fillStyle = rgb([244, 241, 228]); g.beginPath(); g.arc(ox, oy, m, -Math.PI / 2, Math.PI / 2, !waxing)
        g.ellipse(ox, oy, Math.abs(k) * m, m, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === waxing); g.fill()
      }
      for (const [a, b, z] of CLOUDS) {
        const x = ((a + time / 260000 * (.6 + z)) % 1.3 - .15) * w, y = b * hz + 8, c = w * .11 * z
        g.fillStyle = rgb(mix(WHITE, sky[2], .35), .34 * (1 - night * .75))
        g.beginPath(); g.ellipse(x, y, c, c * .16, 0, 0, 7); g.ellipse(x + c * .3, y - c * .12, c * .5, c * .2, 0, 0, 7); g.fill()
      }
      const ink = mix(sky[1], [8, 13, 32], .45 + night * .35), near = mix(ink, NIGHT, .45)
      city(g, w, hz, u, rgb(near), rgb(mix(mix(sky[2], sky[1], .55), ink, .35)), clamp((6 - s.alt) / 10, 0, 1), time)

      // دجلة والانعكاس
      f = g.createLinearGradient(0, hz, 0, h)
      f.addColorStop(0, rgb(mix(sky[2], sky[1], .55))); f.addColorStop(.35, rgb(mix(sky[1], [12, 24, 56], .35))); f.addColorStop(1, rgb(mix(sky[0], [6, 12, 32], .55)))
      g.fillStyle = f; g.fillRect(0, hz, w, h - hz)
      g.fillStyle = rgb(near, .28); g.fillRect(0, hz, w, u * .35)
      for (let i = 0; i < 11; i++) {
        const y = hz + 5 + i * i * .9 + i * 3, l = (r * .7 + i * 3.2) * (.7 + .3 * Math.sin(time / 520 + i * 1.7))
        if (y > h) break
        g.fillStyle = rgb(glow, (day ? .6 : .42) * (1 - i / 12) * clamp(Math.sin(at * Math.PI) * 4, .25, 1))
        g.beginPath(); g.roundRect(ox - l + Math.sin(time / 700 + i) * 3, y, l * 2, 1.8, 1); g.fill()
      }
      for (let i = 0; i < 9; i++) {
        g.fillStyle = rgb(WHITE, .1)
        g.beginPath(); g.roundRect(((RANDOM[i] * 1.1 + time / 60000 * (i % 2 ? 1 : -1)) % 1 + 1) % 1 * w, hz + 12 + i * (h - hz) / 10, lerp(18, 52, RANDOM[i + 9]), 1.3, 1); g.fill()
      }
      if (write(t)) { rise.textContent = `الشروق ${hourText(s.rise)}`; set.textContent = `الغروب ${hourText(s.set)}` }
    },
  }
}
