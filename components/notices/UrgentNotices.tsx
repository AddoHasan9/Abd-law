'use client'
/** العاجل: يبقى ظاهراً فوق أي صفحة حتى «استلمت» — يظهر لحظة وصوله، وأول ما يُفتح الموقع */
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/ui/Icon'
import { needsAck, noticeTime } from '@/lib/notices/model'
import type { NotificationItem } from '@/types/database'

export function UrgentNotices({ items, onAck }: { items: NotificationItem[]; onAck: (id: string) => void }) {
  const waiting = items.filter((n): n is NotificationItem & { sender_id: string } => needsAck({ urgent: !!n.urgent, acked_at: n.acked_at || null, sender_id: n.sender_id || null }))
  if (!waiting.length) return null
  const [n, ...rest] = waiting
  return createPortal(
    <div className="urgent" role="alert">
      <span className="urgent-ic" aria-hidden><Icon name="bell" /></span>
      <div className="urgent-text">
        <b>{n.title}</b>
        {n.description && <p>{n.description}</p>}
        <small>{noticeTime(n.created_at)}{rest.length > 0 && ` · وبعده ${rest.length === 1 ? 'تنبيه عاجل آخر' : `${rest.length} تنبيهات عاجلة`}`}</small>
      </div>
      <div className="urgent-acts">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onAck(n.id)}>استلمت</button>
        {n.link_url && <Link href={n.link_url} className="btn btn-ghost btn-sm">فتح</Link>}
      </div>
    </div>, document.body)
}
