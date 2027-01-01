'use client'
/** ملف الدعوى: الجلسة المفتوحة أولاً (تسجيل النتيجة + التأجيل بخطوة واحدة)، ثم الحكم، ثم سجل الجلسات. */
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import Link from 'next/link'
import { Icon } from '@/components/ui/Icon'
import { Mi } from '@/components/ui/Mi'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { usePermissions } from '@/lib/context/UserRoleContext'
import {
APPEAL_TERMS, CASE_STATUS, CLIENT_ROLES, caseTitle, daysBetween, deadlineFrom, isOpenCase, openSession, sortedSessions,
type CaseStatus, type DecisionInput, type LegalCase, type SessionInput,
} from '@/lib/cases/model'
import { addSessionAction, deleteCaseAction, deleteSessionAction, recordResultAction, setDecisionAction } from '@/app/(app)/cases/actions'
import { NudgeButton } from '@/components/notices/NudgeHost'
import CaseFiles from './CaseFiles'
import CaseMoney from './CaseMoney'
import CasePrint from './CasePrint'
import SessionFields, { emptySession } from './SessionFields'
import { caseFacts, fullDate, leftLabel, time12 } from './format'

type Panel = 'result' | 'session' | 'decision' | null
interface Props { item: LegalCase; today: string; onClose: () => void; onChange: (c: LegalCase) => void; onEdit: () => void; onDeleted: (id: string) => void }

export default function CaseDetailsModal({ item: c, today, onClose, onChange, onEdit, onDeleted }: Props) {
  useModalBodyLock(true, onClose)
  const { can } = usePermissions()
  const canEdit = can('transactions', 'edit')
  const [panel, setPanel] = useState<Panel>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState('')
  const [next, setNext] = useState<SessionInput>(emptySession)
  const [dec, setDec] = useState<DecisionInput>({ status: 'decided', decision_text: c.decision_text, decision_date: c.decision_date, notified_date: c.notified_date, appeal_deadline: c.appeal_deadline })

  const open = isOpenCase(c)
  const session = open ? openSession(c) : null
  const left = session ? daysBetween(today, session.session_date) : 0
  const status = CASE_STATUS[c.status]

  const show = (p: Panel) => { setPanel(p); setResult(''); setNext(emptySession) }
  const run = async (promise: Promise<{ success: true; data?: LegalCase } | { success: false; error: string }>, where: string, ok: string): Promise<boolean> => {
    setBusy(true)
    const r = await runAction(promise, `الدعاوي · ${where}`)
    setBusy(false)
    if (!r?.success) return false
    if (r.data) onChange(r.data)
    toast.success(ok)
    show(null)
    return true
  }
  const setStatus = (s: CaseStatus, ok: string) => run(setDecisionAction(c.id, { status: s }), 'الحالة', ok)
  const remove = async () => {
    if (!(await confirmAction({ title: 'حذف الدعوى', message: `ستُحذف «${caseTitle(c)}» مع كل جلساتها ودفعاتها وملفاتها نهائياً.`, tone: 'danger' }))) return
    const r = await runAction(deleteCaseAction(c.id), 'الدعاوي · الحذف')
    if (r?.success) { toast.success('حُذفت الدعوى'); onDeleted(c.id) }
  }
  const removeSession = async (id: string, date: string) => {
    if (!(await confirmAction({ title: 'حذف الجلسة', message: `ستُحذف جلسة ${fullDate(date)} من السجل.`, tone: 'danger' }))) return
    run(deleteSessionAction(c.id, id), 'الجلسات', 'حُذفت الجلسة')
  }

  if (typeof document === 'undefined') return null
  return createPortal(
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': '680px' } as React.CSSProperties} role="dialog" aria-modal="true" aria-labelledby="cs-title">
        <div className="modal-head">
          <div className="tk-head-ic"><Icon name="gavel" /></div>
          <div className="cs-head">
            <h3 id="cs-title">{caseTitle(c)}</h3>
            {c.case_type === 'labor'
              ? <p>{c.subject} · ضد <b>{c.client_name}</b></p>
              : <p><b>{c.client_name}</b> ({CLIENT_ROLES[c.client_role]}){c.opponent_name && <> ضد {c.opponent_name}</>}</p>}
          </div>
          <span className={`tag tag-${status.tone === 'neutral' ? 'gray' : status.tone}`}>{status.label}</span>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق"><Icon name="x" /></button>
        </div>

        <div className="modal-body tk-body">
          {open && (
            <section className={`cs-next${session && left < 0 ? ' is-late' : ''}`} aria-label="الجلسة القادمة">
              {session ? (
                <div className="cs-next-info">
                  <small>{left < 0 ? 'جلسة تنتظر تسجيل النتيجة' : 'الجلسة القادمة'}</small>
                  <b>{fullDate(session.session_date)}{session.session_time ? ` · ${time12(session.session_time)}` : ''}</b>
                  <span>{leftLabel(left)}{session.purpose ? ` · ${session.purpose}` : ''}</span>
                </div>
              ) : (
                <div className="cs-next-info"><b>لا جلسة محددة</b><span>أضف الموعد القادم حتى يصلك تنبيه قبله.</span></div>
              )}
              {canEdit && !panel && (session
                ? <button type="button" className="btn btn-primary" onClick={() => show('result')}>تسجيل النتيجة</button>
                : <button type="button" className="btn btn-primary" onClick={() => show('session')}>إضافة جلسة</button>)}
            </section>
          )}

          {panel === 'result' && session && (
            <form className="cs-panel" onSubmit={e => { e.preventDefault(); run(recordResultAction(c.id, session.id, result, next.date ? next : null), 'نتيجة الجلسة', next.date ? 'حُفظت النتيجة والموعد التالي' : 'حُفظت نتيجة الجلسة') }}>
              <div className="field">
                <label htmlFor="cs-result">ما جرى في الجلسة <span className="tk-req">*</span></label>
                <textarea id="cs-result" className="input" rows={2} autoFocus required maxLength={2000} value={result} onChange={e => setResult(e.target.value)} placeholder="مثلاً: قُدمت اللائحة، وتأجلت لتبليغ الخصم" />
              </div>
              <p className="tk-label">الجلسة التالية <span className="tk-opt">إن تأجلت</span></p>
              <SessionFields idPrefix="cs-nx" value={next} onChange={setNext} />
              <PanelFoot busy={busy} label="حفظ النتيجة" onCancel={() => show(null)} />
            </form>
          )}
          {panel === 'session' && (
            <form className="cs-panel" onSubmit={e => { e.preventDefault(); run(addSessionAction(c.id, next), 'إضافة جلسة', 'أُضيفت الجلسة') }}>
              <SessionFields idPrefix="cs-add" value={next} onChange={setNext} required />
              <PanelFoot busy={busy} label="إضافة الجلسة" onCancel={() => show(null)} />
            </form>
          )}
          {panel === 'decision' && (
            <form className="cs-panel" onSubmit={e => { e.preventDefault(); run(setDecisionAction(c.id, { ...dec, status: 'decided' }), 'الحكم', 'حُفظ الحكم') }}>
              <div className="field">
                <label htmlFor="cs-dec">خلاصة الحكم <span className="tk-req">*</span></label>
                <textarea id="cs-dec" className="input" rows={3} autoFocus required maxLength={4000} value={dec.decision_text || ''} onChange={e => setDec({ ...dec, decision_text: e.target.value })} />
              </div>
              <div className="cs-grid">
                <div className="field"><label htmlFor="cs-decd">تاريخ الحكم</label><input id="cs-decd" type="date" className="input" value={dec.decision_date || ''} onChange={e => setDec({ ...dec, decision_date: e.target.value })} /></div>
                <div className="field"><label htmlFor="cs-notd">تاريخ التبليغ</label><input id="cs-notd" type="date" className="input" value={dec.notified_date || ''} onChange={e => setDec({ ...dec, notified_date: e.target.value })} /></div>
              </div>
              <div className="field">
                <span className="tk-label">مدة الطعن <span className="tk-opt">{dec.notified_date ? 'اختر لحساب آخر يوم من تاريخ التبليغ' : 'حدد تاريخ التبليغ أولاً'}</span></span>
                <div className="tk-chips">
                  {APPEAL_TERMS.map(t => {
                    const d = dec.notified_date ? deadlineFrom(dec.notified_date, t.days) : null
                    return <button key={t.label} type="button" className="tk-chip" disabled={!d} onClick={() => setDec({ ...dec, appeal_deadline: d })}>{t.label}</button>
                  })}
                </div>
              </div>
              <div className="field">
                <label htmlFor="cs-dead">آخر يوم للطعن</label>
                <input id="cs-dead" type="date" className="input" value={dec.appeal_deadline || ''} onChange={e => setDec({ ...dec, appeal_deadline: e.target.value })} />
                <p className="tk-hint">راجع التاريخ وعدّله إن صادف عطلة رسمية. يصلك تنبيه قبله بثلاثة أيام.</p>
              </div>
              <PanelFoot busy={busy} label="حفظ الحكم" onCancel={() => show(null)} />
            </form>
          )}

          {c.decision_text && panel !== 'decision' && (
            <section className="cs-decision">
              <small>الحكم{c.decision_date && ` · ${fullDate(c.decision_date)}`}</small>
              <p>{c.decision_text}</p>
              {c.appeal_deadline && <span className={c.appeal_deadline < today ? '' : 'is-near'}>آخر يوم للطعن: <b>{fullDate(c.appeal_deadline)}</b>{c.appeal_deadline < today ? ' (انتهت المدة)' : ''}</span>}
            </section>
          )}

          {c.current_state && <section className="cs-decision"><small>وين وصلت</small><p>{c.current_state}</p></section>}

          <CaseMoney c={c} today={today} canEdit={canEdit} busy={busy} run={run} />

          <dl className="cs-facts">
            {caseFacts(c).map(([k, v]) => <div key={k}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}
            {c.company_id && c.company_name && <div><dt>ملف الشركة</dt><dd><Link href={`/commercial/companies/${c.company_id}`} className="cs-link">{c.company_name}</Link></dd></div>}
          </dl>
          {c.notes && <p className="tk-notes">{c.notes}</p>}

          <section>
            <div className="cs-sec-h">
              <h4>سجل الجلسات <span className="num">({c.sessions.length})</span></h4>
              {canEdit && open && session && !panel && <button type="button" className="btn btn-ghost btn-sm" onClick={() => show('session')}><Icon name="plus" /> جلسة</button>}
            </div>
            {c.sessions.length === 0 ? <p className="tk-hint">لم تُسجَّل جلسات بعد.</p> : (
              <ol className="cs-log">
                {sortedSessions(c).map(s => (
                  <li key={s.id} className={s.result ? 'is-done' : ''}>
                    <div>
                      <b>{fullDate(s.session_date)}{s.session_time ? ` · ${time12(s.session_time)}` : ''}</b>
                      {s.purpose && <span>المطلوب: {s.purpose}</span>}
                      {s.result && <p>{s.result}</p>}
                    </div>
                    {canEdit && <button type="button" className="icon-btn" aria-label={`حذف جلسة ${fullDate(s.session_date)}`} disabled={busy} onClick={() => removeSession(s.id, s.session_date)}><Mi n="delete" /></button>}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <CaseFiles caseId={c.id} canEdit={canEdit} />
        </div>

        {!panel && (
          <div className="modal-foot"><div className="cs-foot">
            {canEdit && <>
            <button type="button" className="btn btn-ghost" onClick={() => show('decision')}>{c.status === 'decided' ? 'تعديل الحكم' : 'تسجيل الحكم'}</button>
            <button type="button" className="btn btn-ghost" onClick={onEdit}>تعديل البيانات</button>
            {c.status === 'active' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setStatus('suspended', 'صارت الدعوى مستأخرة')}>مستأخرة</button>}
            {c.status !== 'active' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setStatus('active', 'أُعيدت الدعوى إلى الجارية')}>إعادة إلى الجارية</button>}
            {c.status !== 'closed' && can('transactions', 'close') && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setStatus('closed', 'أُغلقت الدعوى')}>إغلاق</button>}
            {can('transactions', 'delete') && <button type="button" className="btn btn-ghost cs-del" onClick={remove}>حذف</button>}
            </>}
            <NudgeButton className="btn btn-ghost" subject={`دعوى ${caseTitle(c)}`} url={`/cases?c=${c.id}`} />
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>طباعة</button>
          </div></div>
        )}
      </div>
      <CasePrint c={c} />
    </div>,
    document.body,
  )
}

function PanelFoot({ busy, label, onCancel }: { busy: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="cs-panel-foot">
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : label}</button>
      <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>إلغاء</button>
    </div>
  )
}
