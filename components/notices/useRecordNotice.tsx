'use client'
/**
 * «إشعار زميل» داخل نموذج المعاملة: يختار الزميل، وعند الحفظ يصله التنبيه بتفاصيل المعاملة المحفوظة.
 *   const notice = useRecordNotice()   ← {notice.field} أعلى النموذج، و notice.send({ kind, id }) بعد نجاح الحفظ
 */
import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { showError } from '@/components/ui/ConfirmDialog'
import { sendNudgeAction } from '@/app/(app)/notifications/notice-actions'
import { MESSAGE_MAX, firstName, type RecordRef } from '@/lib/notices/model'
import { PeoplePicker, PhoneHint, usePeople } from './people'

export function useRecordNotice() {
  const people = usePeople()
  const reduce = useReducedMotion()
  const [to, setTo] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [urgent, setUrgent] = useState(false)

  const send = (record: RecordRef | null | undefined) => {
    if (!to.length || !record?.id) return
    const names = (people || []).filter(p => to.includes(p.id)).map(p => firstName(p.name)).join(' و')
    setTo([]); setNote(''); setUrgent(false)
    // المعاملة حُفظت فعلاً: فشل التنبيه يُقال وحده ولا يلغي الحفظ
    void sendNudgeAction({ to, message: note, urgent, record })
      .then(r => { if (r.success) { toast.success(`وصل التنبيه لـ ${names}`); window.dispatchEvent(new Event('notices-refresh')) } else void showError(`حُفظت المعاملة، لكن ما وصل التنبيه لـ ${names}. ${r.error}`, 'إشعار زميل') })
      .catch(() => void showError(`حُفظت المعاملة، لكن ما وصل التنبيه لـ ${names}. تأكد من الاتصال وأرسله من زر «نبّه زميل».`, 'إشعار زميل'))
  }

  const on = to.length > 0
  const field = people && people.length > 0 ? (
    <section className={`nz-field${on ? ' is-on' : ''}`} aria-label="إشعار زميل">
      <div className="nz-field-head">
        <span className="nz-field-ic" aria-hidden><Icon name="send" /></span>
        <div><b>إشعار زميل</b><small>{on ? 'يوصله مع الحفظ، ويبقى عنده لحد ما يضغط «استلمت».' : 'اختياري: اختار منو يوصله خبر هاي المعاملة.'}</small></div>
        <PeoplePicker people={people} to={to} onChange={setTo} />
      </div>
      <AnimatePresence initial={false}>
        {on && (
          <motion.div className="nz-field-more" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .22, ease: [.2, .8, .2, 1] }}>
            <div className="nz-note-row">
              <input className="input" value={note} maxLength={MESSAGE_MAX} onChange={e => setNote(e.target.value)} placeholder="ملاحظة للزميل (اختياري)" aria-label="ملاحظة للزميل" />
              <button type="button" aria-pressed={urgent} className={`tk-chip is-urgent${urgent ? ' on' : ''}`} onClick={() => setUrgent(v => !v)}><i className="tk-dot" />عاجل</button>
            </div>
            <PhoneHint people={people} to={to} />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  ) : null

  return { field, send }
}
