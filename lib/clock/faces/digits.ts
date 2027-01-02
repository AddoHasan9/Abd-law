/** أرقام حية: تثخن وترتفع تحت الإصبع، وشريط الثواني تحتها */
import { clockParts, dayMs } from '../time'
import { clamp, DATE_HTML, labels, reduced, Spring, type MountFace } from '../kit'

export const mountDigits: MountFace = host => {
  host.innerHTML = `<div class="clock-row"><span class="clock-hm">${'<i></i>'.repeat(5)}</span>${DATE_HTML}</div><div class="clock-bars">${'<i></i>'.repeat(60)}</div>`
  const write = labels(host), calm = reduced()
  const digits = [...host.querySelectorAll<HTMLElement>('.clock-hm i')].map(el => ({ el, weight: new Spring(160, 16, 700), lift: new Spring(190, 15), ch: '' }))
  const row = host.querySelector<HTMLElement>('.clock-bars')!
  const bars = [...row.children].map(el => ({ el: el as HTMLElement, s: new Spring(240, 18, .27), state: '' }))
  let at: { x: number; y: number } | null = null

  return {
    fps: 60,
    point(p) { at = p },
    destroy() { host.replaceChildren() },
    frame(time, dt, now) {
      const { hm } = clockParts(now), box = digits[0].el.parentElement!
      const spots = at && digits.map(d => ({ x: box.offsetLeft + d.el.offsetLeft + d.el.offsetWidth / 2, y: box.offsetTop + box.offsetHeight / 2 }))
      digits.forEach((d, i) => {
        if (hm[i] !== d.ch) {
          if (d.ch && !calm) { d.el.animate([{ opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 420, easing: 'ease-out' }); d.lift.x = 34 }
          d.ch = hm[i]; d.el.textContent = d.ch
        }
        const near = at && spots ? Math.exp(-(((at.x - spots[i].x) / 52) ** 2) - ((at.y - spots[i].y) / 110) ** 2) : 0
        const breathe = at || calm ? 0 : Math.max(0, Math.sin(time / 1000 * 1.1 - i * .55)) * 84
        d.weight.goal = at ? 380 + near * 520 : 640 + breathe
        d.lift.goal = -near * 9
        d.el.style.fontVariationSettings = `"wght" ${Math.round(clamp(d.weight.step(dt), 100, 900))}`
        d.el.style.transform = `translateY(${d.lift.step(dt).toFixed(2)}px)`
      })
      const sec = dayMs(now) / 1000 % 60, w = row.offsetWidth, low = at && at.y > row.offsetTop - 40
      bars.forEach((b, i) => {
        const gap = Math.abs(i - sec + .5)
        let v = .27 + .55 * Math.exp(-((Math.min(gap, 60 - gap) / 1.7) ** 2))
        if (at) v = Math.max(v, .27 + .73 * Math.exp(-(((at.x - row.offsetLeft - w + (i + .5) / 60 * w) / 20) ** 2)) * (low ? 1 : .25))
        b.s.goal = v
        b.el.style.transform = `scaleY(${b.s.step(dt).toFixed(3)})`
        const state = i === Math.floor(sec) ? 'now' : i < sec ? 'on' : ''
        if (b.state !== state) { b.state = state; b.el.className = state }
      })
      write(now)
    },
  }
}
