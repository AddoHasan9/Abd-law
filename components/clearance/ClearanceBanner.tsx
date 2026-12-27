/** شريط لوحة التحكم: يظهر فقط إذا أكو شركة تنتظر حركة بموضوع الداخلية */
import Link from 'next/link'
import { Mi } from '@/components/ui/Mi'
import { STAGE_ORDER, describe, needsAction, stageOf } from '@/lib/clearance/model'
import type { ClearanceRow } from '@/lib/clearance/store'

export default function ClearanceBanner({ rows, today }: { rows: ClearanceRow[]; today: string }) {
  const items = rows
    .map(row => ({ row, stage: stageOf(row.clearance, row.cert_date, today) }))
    .filter(x => needsAction(x.stage) || (x.stage === 'unknown' && x.row.cert_date))
    .sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage))
  if (!items.length) return null
  return (
    <section className="cl-banner" aria-label="موافقات الداخلية المطلوبة">
      <span className="cl-shield" aria-hidden><Mi n="shield" /></span>
      <ul>
        {items.slice(0, 3).map(({ row, stage }) => (
          <li key={row.company_id}><Link href={`/commercial/clearances?c=${row.company_id}`}><b>{row.name}</b><span>{describe(row.clearance, stage, today).title}</span></Link></li>
        ))}
      </ul>
      <Link href="/commercial/clearances" className="cl-banner-all">{items.length > 3 ? `عرض الكل (${items.length})` : 'فتح'}</Link>
    </section>
  )
}
