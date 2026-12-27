import confetti from 'canvas-confetti'

/** مكتبة القصاصات تقبل أرقام ألوان فقط، فهذه نسخة من البرتقالي والأخضر في tokens.css */
export const BRAND_CONFETTI = ['#F98B32', '#F97316', '#34C28E', '#059669']

/**
 * Triggers a subtle, elegant celebratory confetti burst
 * Perfect for workflow completion, promotion to established, or tax clearance
 */
export function triggerCelebration(options?: confetti.Options) {
  if (typeof window === 'undefined') return

  confetti({
    particleCount: 50,
    spread: 60,
    origin: { y: 0.75 },
    colors: BRAND_CONFETTI,
    disableForReducedMotion: true,
    ...options,
  })
}

export function triggerGrandCelebration() {
  if (typeof window === 'undefined') return

  const count = 200
  const defaults = {
    origin: { y: 0.7 },
    colors: BRAND_CONFETTI,
    disableForReducedMotion: true,
  }

  function fire(particleRatio: number, opts: confetti.Options) {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio),
    })
  }

  fire(0.25, {
    spread: 26,
    startVelocity: 55,
  })
  fire(0.2, {
    spread: 60,
  })
  fire(0.35, {
    spread: 100,
    decay: 0.91,
    scalar: 0.8,
  })
  fire(0.1, {
    spread: 120,
    startVelocity: 25,
    decay: 0.92,
    scalar: 1.2,
  })
  fire(0.1, {
    spread: 120,
    startVelocity: 45,
  })
}
