'use client'
/** تنبيهات الزملاء: ما وصلني (وأجاوب عليه)، وما أرسلته مع حالة كل مستلم */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import AnimatedTabs from '@/components/ui/AnimatedTabs'
import { runAction } from '@/components/ui/ConfirmDialog'
import { RecordSummary } from '@/components/notices/RecordSummary'
import { noticeTime, recipientState, type SentNotice } from '@/lib/notices/model'
import { getNotificationsAction } from '@/app/(app)/notifications/actions'
import { answerNoticeAction, sentNoticesAction } from '@/app/(app)/notifications/notice-actions'
import type { NotificationItem } from '@/types/database'

type Tab = 'in' | 'out'

export default function MyNotices(props: { received: NotificationItem[]; sent: SentNotice[] }) {
  const [tab, setTab] = useState<Tab>('in')
  const [received, setReceived] = useState(props.received)
  const [sent, setSent] = useState(props.sent)
  const [busy, setBusy] = useState<string | null>(null)

  // رسالة جديدة، أو زميل جاوب: تتحدّث القائمتان بلا إعادة تحميل
  useEffect(() => {
    const run = async () => {
      const [r, s] = await Promise.all([getNotificationsAction(), sentNoticesAction()])
      if (r.success) setReceived(r.data.filter(n => n.sender_id))
      setSent(s)
    }
    const on = () => void run().catch(() => {})
    window.addEventListener('notices-refresh', on)
    return () => window.removeEventListener('notices-refresh', on)
  }, [])

  const finish = async (n: NotificationItem) => {
    setBusy(n.id)
    const r = await runAction(answerNoticeAction(n.id, 'done'), 'مساحتي · خلّصتها')
    setBusy(null)
    if (!r?.success) return
    const now = new Date().toISOString()
    setReceived(l => l.map(x => (x.id === n.id ? { ...x, is_read: true, acked_at: x.acked_at || now, done_at: now } : x)))
    window.dispatchEvent(new Event('notices-refresh'))
    toast.success(`وصل الخبر لـ ${n.sender_name?.split(' ')[0] || 'المرسل'}`)
  }

  return (
    <section className="bx-card me-msgs" aria-label="تنبيهات الزملاء">
      <div className="bx-card-head"><h2>تنبيهات الزملاء</h2></div>
      <AnimatedTabs<Tab> layoutId="my-notices" size="sm" activeTab={tab} onChange={setTab}
        tabs={[{ id: 'in', label: 'وصلتني', count: received.filter(n => !n.done_at).length }, { id: 'out', label: 'أرسلتها', count: sent.length }]} />
      {tab === 'in' ? (
        received.length === 0 ? <div className="bx-empty">ما وصلتك تنبيهات بعد</div> : (
          <ul className="me-list">
            {received.slice(0, 12).map(n => (
              <li key={n.id} className={n.done_at ? 'is-done' : ''}>
                <span className="me-who">{n.urgent && <i className="me-urgent">عاجل</i>}{n.record ? n.title.split(':')[0] : n.title}</span>
                {n.record ? <RecordSummary card={n.record} /> : null}
                {(n.record ? n.record.note : n.description) && <p>{n.record ? n.record.note : n.description}</p>}
                <small>{noticeTime(n.created_at)}</small>
                <div className="me-acts">
                  {n.link_url && <Link href={n.link_url} className="btn btn-ghost btn-sm">فتح</Link>}
                  {n.done_at ? <span className="tag tag-ok">خلّصتها</span> : <button type="button" className="btn btn-ghost btn-sm" disabled={busy === n.id} onClick={() => finish(n)}>خلّصتها</button>}
                </div>
              </li>
            ))}
          </ul>
        )
      ) : sent.length === 0 ? <div className="bx-empty">ما أرسلت تنبيهات بعد. اضغط «نبّه زميل» بأي معاملة.</div> : (
        <ul className="me-list">
          {sent.slice(0, 12).map(n => (
            <li key={n.batch}>
              {n.urgent && <span className="me-who"><i className="me-urgent">عاجل</i></span>}
              {n.record ? <RecordSummary card={n.record} /> : null}
              {(n.record ? n.record.note : n.description) && <p>{n.record ? n.record.note : n.description}</p>}
              <small>{noticeTime(n.created_at)}</small>
              <div className="me-to">
                {n.to.map(r => { const s = recipientState(r); return <span key={r.id}>{r.name.split(' ')[0]} <i className={`is-${s.tone}`}>{s.label}</i></span> })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
