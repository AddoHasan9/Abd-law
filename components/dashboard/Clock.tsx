'use client'
/** الوقت والتاريخ (ميلادي وهجري) بتوقيت بغداد. يُرسم بعد التحميل فقط حتى لا يختلف عن رسم الخادم */
import { useEffect, useState } from 'react'
import localFont from 'next/font/local'

// أرقام الساعة فقط (Barlow، رخصة OFL): أرقام متساوية العرض فلا تهتز الساعة كل ثانية
const digits = localFont({ src: '../../app/fonts/clock-digits.woff2', weight: '500', display: 'swap' })

const TZ = 'Asia/Baghdad'
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const dayFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { timeZone: TZ, weekday: 'long' })
const gregFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' })
const hijriFmt = new Intl.DateTimeFormat('ar-IQ-u-ca-islamic-umalqura-nu-latn', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' })

export default function Clock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tick = () => { setNow(new Date()); t = setTimeout(tick, 1000 - (Date.now() % 1000)) }
    tick()
    return () => clearTimeout(t)
  }, [])

  const [h, m, s] = now ? timeFmt.format(now).split(':') : ['--', '--', '--']
  const hour = Number(h) % 24
  const h12 = now ? String(hour % 12 || 12).padStart(2, '0') : '--'
  const period = now ? (hour < 12 ? 'صباحاً' : 'مساءً') : '\u00A0'

  return (
    <div className="day-now">
      <div className={`day-time ${digits.className}`} role="timer" aria-live="off" aria-label={now ? `${h12}:${m} ${period}` : 'الوقت'}>
        <span className="day-hm">{h12}:{m}</span><span className="day-s">{s}</span>
      </div>
      <div className="day-date">
        <b>{now ? dayFmt.format(now) : '\u00A0'} <span>{period}</span></b>
        <span>{now ? gregFmt.format(now) : '\u00A0'}</span>
        <span>{now ? `${hijriFmt.format(now).replace(/\s*هـ$/, '')} هـ` : '\u00A0'}</span>
        <small>بتوقيت بغداد</small>
      </div>
    </div>
  )
}
