'use client'
/** بطاقة الساعة: أربعة أشكال بتوقيت بغداد، تتبدل بالسحب، ويُحفظ آخر اختيار على الجهاز. الرسم والحركة في lib/clock */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { FACES, startPager } from '@/lib/clock/pager'
import { clockParts, dateParts } from '@/lib/clock/time'

/** نص لقارئ الشاشة، يتحدث كل دقيقة */
function SpokenTime() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t) }, [])
  const { hm, period } = clockParts(now), { day, greg, hijri } = dateParts(now)
  return <p className="sr-only" role="timer" aria-live="off">{`${hm} ${period}، ${day}، ${greg}، ${hijri}`}</p>
}

export default function Clock() {
  const view = useRef<HTMLDivElement>(null), pager = useRef<ReturnType<typeof startPager> | null>(null)
  const [face, setFace] = useState(0)

  useEffect(() => {
    const p = pager.current = startPager(view.current!, setFace)
    return () => { p.destroy(); pager.current = null }
  }, [])

  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') pager.current?.step(1)
    else if (e.key === 'ArrowRight') pager.current?.step(-1)
  }

  return (
    <div className="clock-view" ref={view}>
      <SpokenTime />
      {/* محتوى الأشكال يكتبه lib/clock مباشرة (حتى 60 مرة بالثانية) فلا يمر على React */}
      {FACES.map(f => <div key={f.key} className={`clock-slide is-${f.key}`} aria-hidden><div className="clock-face" /></div>)}
      <div className="clock-foot">
        <span>بتوقيت بغداد</span>
        <div className="clock-dots" role="group" aria-label="شكل الساعة" onKeyDown={keys}>
          {FACES.map((f, i) => <button key={f.key} type="button" aria-label={f.label} aria-pressed={i === face} onClick={() => pager.current?.show(i)}><i /></button>)}
        </div>
      </div>
    </div>
  )
}
