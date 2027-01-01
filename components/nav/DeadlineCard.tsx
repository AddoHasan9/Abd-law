'use client'
/** المهل والغرامات أسفل القائمة: وديعة، حسابات ختامية، هويات. تتبدّل كل 10 ثوانٍ وتتوقف عند الوقوف عليها */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/Icon'
import { formatDate, formatMoney } from '@/lib/constants'

export interface DeadlineItem {
  id: string
  companyId: string
  companyName?: string
  title: string
  category: 'deposit' | 'financial_statement' | 'government_id' | 'general'
  categoryLabel: string
  due: string
  daysLeft: number
  amount?: number
  total?: number
  linkUrl: string
}

const status = (d: DeadlineItem) => d.daysLeft < 0 ? `متأخرة ${-d.daysLeft} يوم` : d.daysLeft === 0 ? 'تنتهي اليوم' : d.daysLeft === 1 ? 'تنتهي غداً' : `باقي ${d.daysLeft} يوم`

export default function DeadlineCard({ deadlines = [], item = null }: { deadlines?: DeadlineItem[]; item?: DeadlineItem | null }) {
  const items = deadlines.length ? deadlines : item ? [item] : []
  const count = items.length
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const late = items.filter(d => d.daysLeft <= 0).length

  useEffect(() => {
    if (count < 2 || paused) return
    const t = setInterval(() => setIndex(i => i + 1), 10000)
    return () => clearInterval(t)
  }, [count, paused])

  if (!count) return (
    <section className="side-due" aria-label="المهل">
      <header><b>المهل</b></header>
      <p className="side-due-none">لا توجد مهل قريبة</p>
    </section>
  )

  const at = ((index % count) + count) % count
  const d = items[at]
  const tone = d.daysLeft <= 0 ? ' is-late' : d.daysLeft <= 7 ? ' is-soon' : ''
  return (
    <section className="side-due" aria-label="المهل" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <header>
        <b>المهل</b>
        {late > 0 && <span className="side-due-late"><span className="num">{late}</span> متأخرة</span>}
        {count > 1 && (
          <span className="side-due-nav">
            <button type="button" aria-label="السابقة" onClick={() => setIndex(at - 1)}><Icon name="chev" /></button>
            <span className="num">{at + 1}/{count}</span>
            <button type="button" aria-label="التالية" onClick={() => setIndex(at + 1)}><Icon name="chev" /></button>
          </span>
        )}
      </header>
      <Link key={d.id} href={d.linkUrl} className={`side-due-item${tone}`}>
        <b title={d.companyName || d.title}>{d.companyName || d.title}</b>
        <span>{d.companyName ? d.title : d.categoryLabel}</span>
        <p><em>{status(d)}</em><span className="num">{d.amount && d.daysLeft <= 0 ? formatMoney(d.amount) : formatDate(d.due)}</span></p>
      </Link>
    </section>
  )
}
