'use client'
/**
 * تنبيهات الزملاء التي تنتظر «استلمت»: بطاقة فوق أي صفحة، تظهر لحظة وصولها وأول ما يُفتح الموقع.
 * العادي يمكن تصغيره إلى شريط صغير (يبقى ظاهراً)، والعاجل يبقى كاملاً.
 */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Icon } from '@/components/ui/Icon'
import { firstName, needsAck, noticeTime } from '@/lib/notices/model'
import type { NotificationItem } from '@/types/database'
import { RecordSummary } from './RecordSummary'
import { initial } from './people'

const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const

export function NoticeStack({ items, onAck }: { items: NotificationItem[]; onAck: (id: string) => Promise<boolean> }) {
  const router = useRouter()
  const reduce = useReducedMotion()
  const [small, setSmall] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // العاجل أولاً، ثم الأقدم
  const waiting = items.filter(needsAck).sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || a.created_at.localeCompare(b.created_at))
  const n = waiting[0]
  const newest = waiting.reduce((m, x) => (x.created_at > m ? x.created_at : m), '')
  // تنبيه جديد يفتح البطاقة حتى لو كانت مصغّرة
  useEffect(() => setSmall(false), [newest])

  const ack = async (open?: string | null) => {
    if (!n || busy) return
    setBusy(true)
    setDone(n.id)
    const [ok] = await Promise.all([onAck(n.id), new Promise(r => setTimeout(r, reduce || open ? 0 : 520))])
    setBusy(false)
    setDone(null)
    if (ok && open) router.push(open)
  }

  if (typeof document === 'undefined') return null
  const collapsed = small && !n?.urgent
  return createPortal(
    <div className="nz-stack" role="region" aria-label="تنبيهات الزملاء" aria-live="polite">
      <AnimatePresence mode="popLayout" initial={!reduce}>
        {n && collapsed && (
          <motion.button key="pill" type="button" className="nz-pill" onClick={() => setSmall(false)}
            initial={{ opacity: 0, y: -12, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: .9 }} transition={SPRING}>
            <Icon name="bell" />{waiting.length === 1 ? `تنبيه من ${firstName(n.sender_name)} ينتظرك` : `${waiting.length} تنبيهات تنتظرك`}
          </motion.button>
        )}
        {n && !collapsed && (
          <motion.article key={n.id} className={`nz-card${n.urgent ? ' is-urgent' : ''}${waiting.length > 1 ? ' has-more' : ''}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -40, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -24, scale: .97, transition: { duration: .2 } }} transition={SPRING}>
            <header>
              <span className="nz-av is-lg" aria-hidden>{initial(n.sender_name || '؟')}<motion.i animate={reduce ? undefined : { rotate: [0, -16, 14, -10, 6, 0] }} transition={{ delay: .35, duration: .7 }}><Icon name="bell" /></motion.i></span>
              <div className="nz-from"><b>{n.record?.assigned ? `${firstName(n.sender_name)} كلّفك` : n.record ? `${firstName(n.sender_name)} ينبّهك` : `رسالة من ${firstName(n.sender_name)}`}{n.urgent && <i className="me-urgent">عاجل</i>}</b><small>{noticeTime(n.created_at)}</small></div>
              {waiting.length > 1 && <span className="nz-more num">1 من {waiting.length}</span>}
              {!n.urgent && <button type="button" className="icon-btn" aria-label="تصغير" title="تصغير" onClick={() => setSmall(true)}><Icon name="chev" /></button>}
            </header>
            {n.record ? <RecordSummary card={n.record} /> : null}
            {(n.record ? n.record.note : n.description) && <p className="nz-note">{n.record ? n.record.note : n.description}</p>}
            <footer>
              <button type="button" className={`btn btn-primary nz-ack${done === n.id ? ' is-done' : ''}`} disabled={busy} onClick={() => void ack()}>
                <AnimatePresence mode="wait" initial={false}>
                  {done === n.id
                    ? <motion.span key="ok" initial={{ scale: reduce ? 1 : .4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING}><Icon name="tick" /> تم</motion.span>
                    : <motion.span key="ask" exit={{ opacity: 0 }} transition={{ duration: .1 }}>استلمت</motion.span>}
                </AnimatePresence>
              </button>
              {n.link_url && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void ack(n.link_url)}>{n.record ? 'استلمت وافتح المعاملة' : 'استلمت وافتح'}</button>}
            </footer>
          </motion.article>
        )}
      </AnimatePresence>
    </div>, document.body)
}
