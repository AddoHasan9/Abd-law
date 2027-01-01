'use client'
/** «نبّه زميل»: نافذة واحدة للموقع كله. من أي معاملة تُفتح مربوطة بها، ومن «مساحتي» والجرس تختار المعاملة أولاً */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { runAction } from '@/components/ui/ConfirmDialog'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { findRecordsAction, recordCardAction, sendNudgeAction } from '@/app/(app)/notifications/notice-actions'
import { MESSAGE_MAX, RECORD_ICONS, firstName, type RecordCard, type RecordRef } from '@/lib/notices/model'
import { PeoplePicker, PhoneHint, usePeople } from './people'
import { RecordSummary } from './RecordSummary'

const EVENT = 'nudge-open', LABEL = 'نبّه زميل'
type Found = Awaited<ReturnType<typeof findRecordsAction>>

interface ButtonProps { record?: RecordRef | null; className?: string; iconOnly?: boolean }
export function NudgeButton({ record = null, className, iconOnly = false }: ButtonProps) {
  return (
    <button type="button" className={className || (iconOnly ? 'id-icon-btn nudge-ic' : 'btn btn-ghost btn-sm')} title={iconOnly ? LABEL : undefined} aria-label={LABEL}
      onKeyDown={e => e.stopPropagation()}
      onClick={e => { e.preventDefault(); e.stopPropagation(); window.dispatchEvent(new CustomEvent(EVENT, { detail: record })) }}>
      <Icon name="send" />{!iconOnly && <span>{LABEL}</span>}
    </button>
  )
}

export function NudgeHost() {
  const [target, setTarget] = useState<{ record: RecordRef | null } | null>(null)
  useEffect(() => {
    const open = (e: Event) => setTarget({ record: (e as CustomEvent<RecordRef | null>).detail })
    window.addEventListener(EVENT, open)
    return () => window.removeEventListener(EVENT, open)
  }, [])
  return target ? createPortal(<NudgeDialog record={target.record} onClose={() => setTarget(null)} />, document.body) : null
}

function NudgeDialog({ record: fixed, onClose }: { record: RecordRef | null; onClose: () => void }) {
  // فوق نافذة مفتوحة؟ القفل يخصها، فلا نحرره عند إغلاقنا
  const [lock] = useState(() => !document.body.classList.contains('modal-open'))
  useModalBodyLock(lock)
  const people = usePeople()
  const [record, setRecord] = useState<RecordRef | null>(fixed)
  const [card, setCard] = useState<RecordCard | null | undefined>(undefined)
  const [to, setTo] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!record) return
    let on = true
    setCard(undefined)
    recordCardAction(record).then(c => { if (on) setCard(c) }).catch(() => { if (on) setCard(null) })
    return () => { on = false }
  }, [record])
  // Esc يغلق هذه النافذة وحدها، لا ملف الدعوى المفتوح تحتها
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [onClose])

  const ready = to.length > 0 && (record ? !!card : !!message.trim())
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation() // النافذة قد تكون فوق نموذج معاملة
    if (busy || !ready) return
    setBusy(true)
    const r = await runAction(sendNudgeAction({ to, message, urgent, record }), 'تنبيه زميل')
    setBusy(false)
    if (!r?.success) return
    toast.success(`وصل التنبيه لـ ${(people || []).filter(p => to.includes(p.id)).map(p => firstName(p.name)).join(' و')}`)
    window.dispatchEvent(new Event('notices-refresh'))
    onClose()
  }

  return (
    <div id="modal-root" className="on nudge-root">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': '480px' } as React.CSSProperties} role="dialog" aria-modal="true" aria-labelledby="nudge-h">
        <div className="modal-head">
          <div className="tk-head-ic"><Icon name="send" /></div>
          <h3 id="nudge-h">{LABEL}</h3>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق"><Icon name="x" /></button>
        </div>
        <form onSubmit={submit} className="nudge-form">
          <div className="modal-body tk-body">
            {record ? (
              <div className="nz-preview">
                {card === undefined ? <div className="nz-loading" aria-label="جارٍ التحميل" /> : card ? <RecordSummary card={card} /> : <p className="tk-hint">ما لكينا هاي المعاملة. يمكن انحذفت.</p>}
                {!fixed && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRecord(null)}>تغيير</button>}
              </div>
            ) : <RecordPicker onPick={setRecord} />}
            <div className="field">
              <span className="tk-label">لمن؟</span>
              {people === null ? <p className="tk-hint">جارٍ التحميل…</p> : people.length === 0 ? <p className="tk-hint">لا يوجد زملاء بحساب فعّال. أضفهم من «المستخدمون».</p> : <><PeoplePicker people={people} to={to} onChange={setTo} /><PhoneHint people={people} to={to} /></>}
            </div>
            <div className="field">
              <label htmlFor="nudge-msg">{record ? <>ملاحظة <span className="tk-opt">اختياري</span></> : 'رسالتك'}</label>
              <textarea id="nudge-msg" className="input" rows={2} maxLength={MESSAGE_MAX} value={message} onChange={e => setMessage(e.target.value)} placeholder={record ? 'تفاصيل المعاملة توصله وحدها' : 'مثلاً: نجتمع باچر الساعة 10'} />
            </div>
            <div className="nz-urgent-row">
              <button type="button" aria-pressed={urgent} className={`tk-chip is-urgent${urgent ? ' on' : ''}`} onClick={() => setUrgent(v => !v)}><i className="tk-dot" />عاجل</button>
              <p className="tk-hint">{record || urgent ? 'يبقى ظاهر عنده لحد ما يضغط «استلمت».' : 'رسالة عادية، تظهر له مرة وحدة.'}</p>
            </div>
          </div>
          <div className="modal-foot">
            <button type="submit" className="btn btn-primary" disabled={busy || !ready}>{busy ? 'جارٍ الإرسال…' : 'إرسال'}</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** اختيار الدعوى أو المعاملة: الأحدث تظهر فوراً، والبحث بالاسم */
function RecordPicker({ onPick }: { onPick: (r: RecordRef) => void }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  useEffect(() => {
    let on = true
    const t = setTimeout(() => { findRecordsAction(q).then(r => { if (on) setFound(r) }).catch(() => { if (on) setFound([]) }) }, q ? 300 : 0)
    return () => { on = false; clearTimeout(t) }
  }, [q])
  return (
    <div className="field">
      <label htmlFor="nudge-find">عن أي دعوى أو معاملة؟ <span className="tk-opt">اختياري</span></label>
      <input id="nudge-find" type="search" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث باسم الشركة أو الموظف" autoComplete="off" />
      {found && found.length === 0 && <p className="tk-hint">{q ? 'لا نتائج لبحثك.' : 'لا توجد معاملات بعد.'}</p>}
      {found && found.length > 0 && (
        <ul className="nz-found">
          {found.map(f => (
            <li key={`${f.kind}-${f.id}`}><button type="button" onClick={() => onPick({ kind: f.kind, id: f.id })}><Icon name={RECORD_ICONS[f.kind]} /><b>{f.name}</b><small>{f.section}</small></button></li>
          ))}
        </ul>
      )}
    </div>
  )
}
