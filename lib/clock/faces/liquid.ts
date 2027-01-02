/** أرقام سائلة: كل رقم خط واحد من 80 نقطة، وكل نقطة نابض، فيذوب الرقم ويتحول لما بعده */
import { clockParts, dayMs } from '../time'
import { canvas2d, DATE_HTML, inkColors, labels, reduced, Spring, type MountFace } from '../kit'

const N = 80
const PATHS = [
  'M50 10C78 10 90 42 90 80C90 118 78 150 50 150C22 150 10 118 10 80C10 42 22 10 50 10', 'M24 38L56 10L56 150',
  'M12 46C12 22 30 10 51 10C73 10 88 25 88 47C88 76 52 102 12 150L90 150',
  'M14 32C21 17 34 10 50 10C72 10 86 24 86 43C86 64 70 76 48 76C74 76 90 92 90 113C90 136 72 150 49 150C31 150 17 142 10 126', 'M70 150L70 10L8 110L96 110',
  'M82 10L27 10L18 74C28 63 38 59 51 59C75 59 90 77 90 103C90 132 72 150 48 150C30 150 17 142 10 128',
  'M76 12C40 30 10 65 10 102C10 132 28 150 50 150C74 150 90 132 90 105C90 79 73 63 52 63C32 63 16 77 11 97', 'M10 10L90 10L40 150',
  'M50 76C28 76 16 62 16 43C16 24 30 10 50 10C70 10 84 24 84 43C84 62 72 76 50 76C26 76 10 92 10 113C10 136 27 150 50 150C73 150 90 136 90 113C90 92 74 76 50 76',
  'M24 148C60 130 90 95 90 58C90 28 72 10 50 10C26 10 10 28 10 55C10 81 27 97 48 97C68 97 84 83 89 63',
]
let shapes: Float32Array[] | undefined
const loadShapes = () => shapes ??= PATHS.map(d => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'), out = new Float32Array(N * 2)
  path.setAttribute('d', d)
  const len = path.getTotalLength()
  for (let i = 0; i < N; i++) { const p = path.getPointAtLength(len * i / (N - 1)); out[i * 2] = p.x; out[i * 2 + 1] = p.y }
  return out
})

export const mountLiquid: MountFace = host => {
  host.innerHTML = `<div class="clock-low">${DATE_HTML}</div>`
  const canvas = canvas2d(host), ink = inkColors(host), write = labels(host), calm = reduced(), all = loadShapes()
  const glyphs = Array.from({ length: 6 }, () => ({ p: null as Float32Array | null, v: new Float32Array(N * 2) }))
  const colon = [new Spring(120, 12, 1), new Spring(120, 12, 1)]
  let at: { x: number; y: number } | null = null

  const draw = (g: CanvasRenderingContext2D, k: number, digit: number, X: number, Y: number, s: number, width: number, dt: number, color: string) => {
    const o = glyphs[k], to = all[digit], p = o.p ??= Float32Array.from(to), v = o.v
    if (calm) p.set(to)
    else for (let n = Math.ceil(dt / 8), h = dt / n / 1000; n--;) for (let i = 0; i < N; i++) {
      const a = i * 2, b = a + 1
      let tx = to[a], ty = to[b]
      if (at) {
        const ex = tx - (at.x - X) / s, ey = ty - (at.y - Y) / s, l = Math.hypot(ex, ey) || 1, push = Math.exp(-((l * s / 46) ** 2)) * 26
        tx += ex / l * push; ty += ey / l * push
      }
      const stiff = 118 + 72 * Math.sin(i / N * Math.PI)
      v[a] += ((tx - p[a]) * stiff - v[a] * 17) * h; v[b] += ((ty - p[b]) * stiff - v[b] * 17) * h
      p[a] += v[a] * h; p[b] += v[b] * h
    }
    g.strokeStyle = color; g.lineWidth = width * s
    g.beginPath(); g.moveTo(X + p[0] * s, Y + p[1] * s)
    for (let i = 1; i < N - 1; i++) { const a = i * 2; g.quadraticCurveTo(X + p[a] * s, Y + p[a + 1] * s, X + (p[a] + p[a + 2]) / 2 * s, Y + (p[a + 1] + p[a + 3]) / 2 * s) }
    g.lineTo(X + p[N * 2 - 2] * s, Y + p[N * 2 - 1] * s); g.stroke()
  }

  return {
    fps: 60,
    point(p) { at = p },
    destroy() { ink.destroy(); canvas.destroy(); host.replaceChildren() },
    frame(_, dt, now) {
      const { hm, sec } = clockParts(now), g = canvas.begin(), { w, h } = canvas.size
      const s = Math.min((w - 48) / 548, (h - 148) / 160), x0 = (w - 548 * s) / 2, small = .28, y1 = h - 44 - 160 * small
      g.lineCap = g.lineJoin = 'round'
      ;[0, 122, 326, 448].forEach((x, i) => draw(g, i, +hm.replace(':', '')[i], x0 + x * s, 24, s, 17, dt, ink.c.ink))
      draw(g, 4, +sec[0], 20, y1, small, 19, dt, ink.c.hot)
      draw(g, 5, +sec[1], 54, y1, small, 19, dt, ink.c.hot)
      colon.forEach((c, i) => {
        c.goal = calm ? 1 : dayMs(now) % 1000 < 500 ? 1.15 : .8
        g.fillStyle = ink.c.ink; g.beginPath(); g.arc(x0 + 274 * s, 24 + (i ? 112 : 50) * s, 10.5 * s * c.step(dt), 0, 7); g.fill()
      })
      write(now)
    },
  }
}
