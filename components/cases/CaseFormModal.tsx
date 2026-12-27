'use client'
/** إضافة/تعديل دعوى. الإلزامي حقلان فقط (الموضوع والموكل)، والباقي يُكمَّل لاحقاً. */
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { runAction } from '@/components/ui/ConfirmDialog'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { formatNumberWithCommas } from '@/lib/constants'
import {
  CASE_STAGES, CASE_TYPES, CLIENT_ROLES, COURTS,
  type CaseInput, type CaseStage, type CaseType, type ClientRole, type LegalCase, type SessionInput,
} from '@/lib/cases/model'
import { caseFormOptionsAction, saveCaseAction } from '@/app/(app)/cases/actions'
import SessionFields, { emptySession } from './SessionFields'

const BLANK: CaseInput = { subject: '', case_type: 'civil', stage: 'first', client_name: '', client_role: 'plaintiff' }

interface Props { open: boolean; item: LegalCase | null; onClose: () => void; onSaved: (c: LegalCase) => void }

export default function CaseFormModal({ open, item, onClose, onSaved }: Props) {
  useModalBodyLock(open, onClose)
  const [f, setF] = useState<CaseInput>(BLANK)
  const [session, setSession] = useState<SessionInput>(emptySession)
  const [saving, setSaving] = useState(false)
  const [opts, setOpts] = useState<{ companies: { id: string; name: string }[]; people: { id: string; name: string }[]; me: string }>({ companies: [], people: [], me: '' })

  useEffect(() => {
    if (!open) return
    setF(item ? { ...item } : BLANK)
    setSession(emptySession)
    caseFormOptionsAction().then(r => { if (r.success && r.data) setOpts(r.data) }).catch(() => null)
  }, [open, item])

  const set = <K extends keyof CaseInput>(k: K, v: CaseInput[K]) => setF(s => ({ ...s, [k]: v }))
  const companyNames = useMemo(() => opts.companies.map(c => c.name), [opts.companies])

  /** اسم الموكل إذا طابق شركة في النظام تُربط الدعوى بها تلقائياً */
  const setClient = (name: string) => setF(s => ({ ...s, client_name: name, company_id: opts.companies.find(c => c.name === name.trim())?.id || null }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const res = await runAction(saveCaseAction({
      subject: f.subject, case_no: f.case_no, court: f.court, case_type: f.case_type, stage: f.stage,
      client_name: f.client_name, client_role: f.client_role, opponent_name: f.opponent_name, opponent_lawyer: f.opponent_lawyer,
      company_id: f.company_id, assignee_id: f.assignee_id, filed_date: f.filed_date, claim_amount: f.claim_amount, notes: f.notes,
    }, item?.id, session.date ? session : null), 'الدعاوي · الحفظ')
    setSaving(false)
    if (!res?.success) return
    if (res.data) onSaved(res.data)
    toast.success(item ? 'حُفظت التعديلات' : 'أُضيفت الدعوى')
    onClose()
  }

  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': '640px' } as React.CSSProperties} role="dialog" aria-modal="true" aria-labelledby="cs-form-title">
        <div className="modal-head">
          <div className="tk-head-ic"><Icon name="gavel" /></div>
          <h3 id="cs-form-title">{item ? 'تعديل الدعوى' : 'دعوى جديدة'}</h3>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق"><Icon name="x" /></button>
        </div>
        <form onSubmit={submit} className="cs-form">
          <div className="modal-body tk-body">
            <div className="field">
              <label htmlFor="cs-subject">موضوع الدعوى <span className="tk-req">*</span></label>
              <input id="cs-subject" className="input" autoFocus required maxLength={300} value={f.subject} onChange={e => set('subject', e.target.value)} placeholder="مثلاً: مطالبة بمبلغ، تخلية مأجور" />
            </div>

            <div className="cs-grid">
              <div className="field">
                <label htmlFor="cs-client">الموكل <span className="tk-req">*</span></label>
                <input id="cs-client" className="input" list="cs-companies" required maxLength={200} value={f.client_name} onChange={e => setClient(e.target.value)} placeholder="شخص أو شركة" />
                <datalist id="cs-companies">{companyNames.map(n => <option key={n} value={n} />)}</datalist>
                {f.company_id && <p className="tk-hint">مرتبطة بملف الشركة في النظام.</p>}
              </div>
              <div className="field">
                <label htmlFor="cs-role">صفته</label>
                <select id="cs-role" className="input" value={f.client_role} onChange={e => set('client_role', e.target.value as ClientRole)}>
                  {Object.entries(CLIENT_ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cs-opp">الخصم</label>
                <input id="cs-opp" className="input" maxLength={200} value={f.opponent_name || ''} onChange={e => set('opponent_name', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cs-opplaw">وكيل الخصم</label>
                <input id="cs-opplaw" className="input" maxLength={200} value={f.opponent_lawyer || ''} onChange={e => set('opponent_lawyer', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cs-court">المحكمة</label>
                <input id="cs-court" className="input" list="cs-courts" maxLength={200} value={f.court || ''} onChange={e => set('court', e.target.value)} placeholder="مثلاً: محكمة بداءة الكرخ" />
                <datalist id="cs-courts">{COURTS.map(c => <option key={c} value={c} />)}</datalist>
              </div>
              <div className="field">
                <label htmlFor="cs-no">رقم الدعوى</label>
                <input id="cs-no" className="input" maxLength={100} value={f.case_no || ''} onChange={e => set('case_no', e.target.value)} placeholder="1250/ب/2026" />
              </div>
              <div className="field">
                <label htmlFor="cs-type">النوع</label>
                <select id="cs-type" className="input" value={f.case_type} onChange={e => set('case_type', e.target.value as CaseType)}>
                  {Object.entries(CASE_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cs-stage">المرحلة</label>
                <select id="cs-stage" className="input" value={f.stage} onChange={e => set('stage', e.target.value as CaseStage)}>
                  {Object.entries(CASE_STAGES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>

            {!item && (
              <fieldset className="cs-fieldset">
                <legend>الجلسة القادمة <span className="tk-opt">إن كان موعدها معروفاً</span></legend>
                <SessionFields idPrefix="cs-first" value={session} onChange={setSession} />
              </fieldset>
            )}

            <div className="cs-grid">
              <div className="field">
                <label htmlFor="cs-who">المحامي المسؤول <span className="tk-opt">يصله التنبيه</span></label>
                <select id="cs-who" className="input" value={f.assignee_id || ''} onChange={e => set('assignee_id', e.target.value || null)}>
                  <option value="">أنا</option>
                  {opts.people.filter(p => p.id !== opts.me || p.id === f.assignee_id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cs-filed">تاريخ إقامة الدعوى</label>
                <input id="cs-filed" type="date" className="input" value={f.filed_date || ''} onChange={e => set('filed_date', e.target.value || null)} />
              </div>
              <div className="field">
                <label htmlFor="cs-amount">مبلغ المطالبة (د.ع)</label>
                <input id="cs-amount" className="input num" inputMode="numeric" value={f.claim_amount != null ? formatNumberWithCommas(String(f.claim_amount)) : ''}
                  onChange={e => { const n = e.target.value.replace(/[^\d]/g, ''); set('claim_amount', n ? Number(n) : null) }} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="cs-notes">ملاحظات</label>
              <textarea id="cs-notes" className="input" rows={3} maxLength={4000} value={f.notes || ''} onChange={e => set('notes', e.target.value)} />
            </div>
          </div>
          <div className="modal-foot">
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جارٍ الحفظ…' : item ? 'حفظ التعديلات' : 'إضافة الدعوى'}</button>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>إلغاء</button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
