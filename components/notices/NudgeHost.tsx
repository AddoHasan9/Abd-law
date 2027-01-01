'use client'
/** نافذة «نبّه زميل»: واحدة للموقع كله، تُفتح من أي زر NudgeButton وتحمل رابط الشي المفتوح */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { runAction } from '@/components/ui/ConfirmDialog'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { nudgePeopleAction, sendNudgeAction } from '@/app/(app)/notifications/notice-actions'
import { MESSAGE_MAX, type NudgePerson } from '@/lib/notices/model'

interface Target { subject?: string; url?: string }
const EVENT = 'nudge-open', LABEL = 'نبّه زميل'

export function NudgeButton({ subject, url, className = 'btn btn-ghost btn-sm', iconOnly = false }: Target & { className?: string; iconOnly?: boolean }) {
  return (
    <button type="button" className={className} title={iconOnly ? LABEL : undefined} aria-label={subject ? `${LABEL}: ${subject}` : LABEL}
      onClick={e => { e.stopPropagation(); window.dispatchEvent(new CustomEvent<Target>(EVENT, { detail: { subject, url } })) }}>
      <Icon name="send" />{!iconOnly && ` ${LABEL}`}
    </button>
  )
}

export function NudgeHost() {
  const [target, setTarget] = useState<Target | null>(null)
  useEffect(() => {
    const open = (e: Event) => setTarget((e as CustomEvent<Target>).detail || {})
    window.addEventListener(EVENT, open)
    return () => window.removeEventListener(EVENT, open)
  }, [])
  return target ? createPortal(<NudgeDialog target={target} onClose={() => setTarget(null)} />, document.body) : null
}

function NudgeDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  // فوق نافذة مفتوحة؟ القفل يخصها، فلا نحرره عند إغلاقنا
  const [lock] = useState(() => !document.body.classList.contains('modal-open'))
  useModalBodyLock(lock)
  const [people, setPeople] = useState<NudgePerson[] | null>(null)
  const [to, setTo] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => { nudgePeopleAction().then(setPeople).catch(() => setPeople([])) }, [])
  // Esc يغلق هذه النافذة وحدها، لا ملف الدعوى المفتوح تحتها
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [onClose])

  const all = !!people?.length && to.length === people.length
  const toggle = (id: string) => setTo(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]))
  const noPhone = (people || []).filter(p => to.includes(p.id) && !p.hasPhone).map(p => p.name.split(' ')[0])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    const r = await runAction(sendNudgeAction({ to, message, urgent, ...target }), 'تنبيه زميل')
    setBusy(false)
    if (!r?.success) return
    toast.success(to.length > 1 ? `وصل التنبيه لـ ${to.length} زملاء` : `وصل التنبيه لـ ${people?.find(p => p.id === to[0])?.name.split(' ')[0] || 'زميلك'}`)
    window.dispatchEvent(new Event('notices-refresh'))
    onClose()
  }

  return (
    <div id="modal-root" className="on nudge-root">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': '480px' } as React.CSSProperties} role="dialog" aria-modal="true" aria-labelledby="nudge-h">
        <div className="modal-head">
          <div className="tk-head-ic"><Icon name="send" /></div>
          <div className="cs-head"><h3 id="nudge-h">نبّه زميل</h3>{target.subject && <p>{target.subject}</p>}</div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق"><Icon name="x" /></button>
        </div>
        <form onSubmit={submit} className="nudge-form">
          <div className="modal-body tk-body">
            <div className="field">
              <span className="tk-label">لمن؟</span>
              {people === null ? <p className="tk-hint">جارٍ التحميل…</p> : people.length === 0 ? <p className="tk-hint">لا يوجد زملاء بحساب فعّال. أضفهم من «المستخدمون».</p> : (
                <div className="tk-chips" role="group" aria-label="المستلمون">
                  {people.map(p => <button key={p.id} type="button" aria-pressed={to.includes(p.id)} className={`tk-chip${to.includes(p.id) ? ' on' : ''}`} onClick={() => toggle(p.id)}>{p.name}</button>)}
                  {people.length > 1 && <button type="button" aria-pressed={all} className={`tk-chip${all ? ' on' : ''}`} onClick={() => setTo(all ? [] : people.map(p => p.id))}>الكل</button>}
                </div>
              )}
              {noPhone.length > 0 && <p className="tk-hint">{noPhone.join(' و')} ما مفعّل إشعارات الهاتف: يشوف التنبيه أول ما يفتح الموقع.</p>}
            </div>
            <div className="field">
              <label htmlFor="nudge-msg">رسالتك</label>
              <textarea id="nudge-msg" className="input" rows={3} maxLength={MESSAGE_MAX} value={message} onChange={e => setMessage(e.target.value)} placeholder="مثلاً: راجع المحكمة باچر وشوف موعد الجلسة" />
            </div>
            <div className="field">
              <span className="tk-label">النوع</span>
              <div className="tk-chips" role="radiogroup" aria-label="نوع التنبيه">
                <button type="button" role="radio" aria-checked={!urgent} className={`tk-chip${!urgent ? ' on' : ''}`} onClick={() => setUrgent(false)}>عادي</button>
                <button type="button" role="radio" aria-checked={urgent} className={`tk-chip is-urgent${urgent ? ' on' : ''}`} onClick={() => setUrgent(true)}><i className="tk-dot" />عاجل</button>
              </div>
              <p className="tk-hint">{urgent ? 'يبقى ظاهر بالموقع عنده لحد ما يضغط «استلمت».' : 'يوصله مرة وحدة.'}</p>
            </div>
          </div>
          <div className="modal-foot">
            <button type="submit" className="btn btn-primary" disabled={busy || !to.length || !message.trim()}>{busy ? 'جارٍ الإرسال…' : 'إرسال'}</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  )
}
