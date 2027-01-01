'use client'
/**
 * إضافة/تعديل دعوى. الافتراضي دعوى عمالية (موظف يشتكي على الشركة) لأنها الأغلب؛
 * والأنواع الأخرى تستعمل نفس النموذج بلا حقول الموظف.
 */
import { useEffect, useState } from 'react'
import { useRecordNotice } from '@/components/notices/useRecordNotice'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { runAction } from '@/components/ui/ConfirmDialog'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { baghdadNow } from '@/lib/push/time'
import {
CASE_STAGES, CASE_TYPES, CLIENT_ROLES, COMPLAINTS, COURTS, DEFAULT_EMPLOYER, EMPLOYEE_STATUS, LABOR_COURT,
type CaseInput, type CaseStage, type CaseType, type ClientRole, type EmployeeStatus, type LegalCase, type SessionInput,
} from '@/lib/cases/model'
import { caseFormOptionsAction, saveCaseAction } from '@/app/(app)/cases/actions'
import ClientPicker, { type ClientSource, type ClientValue } from './ClientPicker'
import MoneyInput from './MoneyInput'
import SessionFields, { emptySession } from './SessionFields'

const OTHER_TYPES = (Object.entries(CASE_TYPES) as [CaseType, string][]).filter(([v]) => v !== 'labor')

/** دعوى عمالية جديدة: الشركة تُقترح من آخر دعوى عمالية */
const blankLabor = (last: LegalCase | null): CaseInput => ({
  subject: '', case_type: 'labor', stage: 'first', client_role: 'defendant', court: last?.court || LABOR_COURT, employee_status: 'former', complaints: [],
  client_name: last?.client_name || DEFAULT_EMPLOYER, client_kind: last?.client_kind || 'company', company_id: last?.company_id || null,
})
const sourceOf = (c: CaseInput): ClientSource => (c.client_kind === 'person' ? 'person' : c.company_id ? 'mine' : 'typed')

interface Props { open: boolean; item: LegalCase | null; last: LegalCase | null; onClose: () => void; onSaved: (c: LegalCase) => void }

export default function CaseFormModal({ open, item, last, onClose, onSaved }: Props) {
  useModalBodyLock(open, onClose)
  const [f, setF] = useState<CaseInput>(() => blankLabor(null))
  const [source, setSource] = useState<ClientSource>('typed')
  const [session, setSession] = useState<SessionInput>(emptySession)
  const [paid, setPaid] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const notice = useRecordNotice()
  const [opts, setOpts] = useState<{ companies: { id: string; name: string }[]; people: { id: string; name: string }[]; me: string }>({ companies: [], people: [], me: '' })

  useEffect(() => {
    if (!open) return
    const start = item ? { ...item } : blankLabor(last)
    setF(start)
    setSource(sourceOf(start))
    setSession(emptySession)
    setPaid(null)
    caseFormOptionsAction().then(r => { if (r.success && r.data) setOpts(r.data) }).catch(() => null)
    // آخر دعوى تُقرأ عند الفتح فقط، حتى لا يُمسح ما كُتب إذا تحدثت القائمة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item])

  const set = <K extends keyof CaseInput>(k: K, v: CaseInput[K]) => setF(s => ({ ...s, [k]: v }))
  const labor = f.case_type === 'labor'
  const complaints = f.complaints || []
  const toggleComplaint = (x: string) => set('complaints', complaints.includes(x) ? complaints.filter(y => y !== x) : [...complaints, x])

  const setType = (t: CaseType) => setF(s => {
    if (item || (s.case_type === 'labor') === (t === 'labor')) return { ...s, case_type: t }
    // دعوى جديدة: الصفة والمحكمة المقترحة تتبعان النوع
    return t === 'labor' ? { ...s, case_type: t, client_role: 'defendant', court: s.court || LABOR_COURT } : { ...s, case_type: t, client_role: 'plaintiff', court: s.court === LABOR_COURT ? '' : s.court }
  })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const res = await runAction(saveCaseAction({
      subject: f.subject, case_no: f.case_no, court: f.court, case_type: f.case_type, stage: f.stage,
      client_name: f.client_name, client_kind: f.client_kind, client_role: f.client_role, company_id: f.company_id,
      opponent_name: f.opponent_name, opponent_phone: f.opponent_phone, opponent_lawyer: f.opponent_lawyer,
      complaints, employee_status: f.employee_status, job_title: f.job_title, work_start: f.work_start, work_end: f.work_end, last_salary: f.last_salary,
      current_state: f.current_state, assignee_id: f.assignee_id, filed_date: f.filed_date, claim_amount: f.claim_amount, notes: f.notes,
    }, item?.id, session.date ? session : null, paid ? { amount: paid, paid_on: baghdadNow().date, note: 'مدفوع قبل تسجيل الدعوى' } : null), 'الدعاوي · الحفظ')
    setSaving(false)
    if (!res?.success) return
    if (res.data) { onSaved(res.data); notice.send({ kind: 'case', id: res.data.id }) }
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
            {notice.field}
            <div className="field">
              <span className="tk-label" id="cs-type-l">نوع الدعوى</span>
              <div className="tk-chips" role="group" aria-labelledby="cs-type-l">
                <button type="button" aria-pressed={labor} className={`tk-chip${labor ? ' on' : ''}`} onClick={() => setType('labor')}>عمالية (موظف)</button>
                <button type="button" aria-pressed={!labor} className={`tk-chip${labor ? '' : ' on'}`} onClick={() => labor && setType('civil')}>نوع آخر</button>
              </div>
              {!labor && (
                <select className="input" aria-label="نوع الدعوى" value={f.case_type} onChange={e => setType(e.target.value as CaseType)}>
                  {OTHER_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              )}
            </div>

            {labor && (
              <fieldset className="cs-fieldset">
                <legend>الموظف</legend>
                <div className="field">
                  <label htmlFor="cs-emp">اسم الموظف <span className="tk-req">*</span></label>
                  <input id="cs-emp" className="input" required maxLength={200} value={f.opponent_name || ''} onChange={e => set('opponent_name', e.target.value)} placeholder="الاسم الثلاثي" />
                  <div className="tk-chips" role="group" aria-label="صفة الموظف">
                    {(Object.entries(EMPLOYEE_STATUS) as [EmployeeStatus, string][]).map(([v, l]) => <button key={v} type="button" aria-pressed={f.employee_status === v} className={`tk-chip${f.employee_status === v ? ' on' : ''}`} onClick={() => set('employee_status', v)}>{l}</button>)}
                  </div>
                </div>
                <div className="cs-grid">
                  <div className="field"><label htmlFor="cs-job">الوظيفة</label><input id="cs-job" className="input" maxLength={120} value={f.job_title || ''} onChange={e => set('job_title', e.target.value)} placeholder="مثلاً: سائق، محاسب" /></div>
                  <Phone value={f.opponent_phone} onChange={v => set('opponent_phone', v)} />
                  <div className="field"><label htmlFor="cs-ws">تاريخ المباشرة</label><input id="cs-ws" type="date" className="input" value={f.work_start || ''} onChange={e => set('work_start', e.target.value || null)} /></div>
                  <div className="field"><label htmlFor="cs-we">تاريخ ترك العمل</label><input id="cs-we" type="date" className="input" min={f.work_start || undefined} value={f.work_end || ''} onChange={e => set('work_end', e.target.value || null)} /></div>
                  <div className="field"><label htmlFor="cs-sal">آخر راتب (د.ع)</label><MoneyInput id="cs-sal" value={f.last_salary} onChange={n => set('last_salary', n)} /></div>
                </div>
              </fieldset>
            )}

            {labor && (
              <div className="field">
                <span className="tk-label" id="cs-comp-l">نوع الشكوى <span className="tk-opt">تكدر تختار أكثر من واحد</span></span>
                <div className="tk-chips" role="group" aria-labelledby="cs-comp-l">
                  {COMPLAINTS.map(x => <button key={x} type="button" aria-pressed={complaints.includes(x)} className={`tk-chip${complaints.includes(x) ? ' on' : ''}`} onClick={() => toggleComplaint(x)}>{x}</button>)}
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="cs-subject">موضوع الدعوى {complaints.length && labor ? <span className="tk-opt">اختياري، يُؤخذ من نوع الشكوى</span> : <span className="tk-req">*</span>}</label>
              <input id="cs-subject" className="input" required={!(labor && complaints.length)} maxLength={300} value={f.subject} onChange={e => set('subject', e.target.value)}
                placeholder={labor ? complaints.join('، ') || 'مثلاً: مطالبة بمستحقات' : 'مثلاً: مطالبة بمبلغ، تخلية مأجور'} />
            </div>

            <ClientPicker label={labor ? 'الشركة المشتكى عليها (موكلنا)' : 'الموكل'} source={source} onSource={setSource} companies={opts.companies}
              value={{ client_name: f.client_name, client_kind: f.client_kind || 'company', company_id: f.company_id || null }} onChange={(v: ClientValue) => setF(s => ({ ...s, ...v }))} />

            {!labor && (
              <div className="cs-grid">
                <div className="field"><label htmlFor="cs-opp">الخصم</label><input id="cs-opp" className="input" maxLength={200} value={f.opponent_name || ''} onChange={e => set('opponent_name', e.target.value)} /></div>
                <Phone value={f.opponent_phone} onChange={v => set('opponent_phone', v)} />
              </div>
            )}

            <div className="cs-grid">
              <div className="field"><label htmlFor="cs-amount">{labor ? 'كم يطلب؟ (د.ع)' : 'مبلغ المطالبة (د.ع)'}</label><MoneyInput id="cs-amount" value={f.claim_amount} onChange={n => set('claim_amount', n)} /></div>
              {!item && <div className="field"><label htmlFor="cs-paid">{labor ? 'كم دفعنا له؟ (د.ع)' : 'المدفوع (د.ع)'}</label><MoneyInput id="cs-paid" value={paid} onChange={setPaid} /></div>}
            </div>
            {item && <p className="tk-hint">الدفعات تُسجل من ملف الدعوى، زر «دفعة».</p>}

            <fieldset className="cs-fieldset">
              <legend>وين وصلت</legend>
              <div className="cs-grid">
                <div className="field">
                  <label htmlFor="cs-court">المحكمة</label>
                  <input id="cs-court" className="input" list="cs-courts" maxLength={200} value={f.court || ''} onChange={e => set('court', e.target.value)} />
                  <datalist id="cs-courts">{COURTS.map(c => <option key={c} value={c} />)}</datalist>
                </div>
                <div className="field"><label htmlFor="cs-no">رقم الدعوى</label><input id="cs-no" className="input" maxLength={100} value={f.case_no || ''} onChange={e => set('case_no', e.target.value)} /></div>
                <div className="field">
                  <label htmlFor="cs-stage">المرحلة</label>
                  <select id="cs-stage" className="input" value={f.stage} onChange={e => set('stage', e.target.value as CaseStage)}>
                    {Object.entries(CASE_STAGES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="cs-state">آخر ما صار فيها</label>
                <textarea id="cs-state" className="input" rows={2} maxLength={1000} value={f.current_state || ''} onChange={e => set('current_state', e.target.value)} placeholder="مثلاً: قدمنا اللائحة وننتظر تقرير الخبير" />
              </div>
            </fieldset>

            {!item && (
              <fieldset className="cs-fieldset">
                <legend>الجلسة القادمة <span className="tk-opt">إن كان موعدها معروفاً</span></legend>
                <SessionFields idPrefix="cs-first" value={session} onChange={setSession} />
              </fieldset>
            )}

            <div className="field">
              <label htmlFor="cs-notes">تفاصيل الدعوى</label>
              <textarea id="cs-notes" className="input" rows={3} maxLength={4000} value={f.notes || ''} onChange={e => set('notes', e.target.value)} />
            </div>

            <details className="cs-more">
              <summary>بيانات إضافية</summary>
              <div className="cs-grid">
                <div className="field">
                  <label htmlFor="cs-who">المحامي المسؤول <span className="tk-opt">يصله التنبيه</span></label>
                  <select id="cs-who" className="input" value={f.assignee_id || ''} onChange={e => set('assignee_id', e.target.value || null)}>
                    <option value="">أنا</option>
                    {opts.people.filter(p => p.id !== opts.me || p.id === f.assignee_id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="field"><label htmlFor="cs-filed">تاريخ إقامة الدعوى</label><input id="cs-filed" type="date" className="input" value={f.filed_date || ''} onChange={e => set('filed_date', e.target.value || null)} /></div>
                <div className="field"><label htmlFor="cs-opplaw">{labor ? 'وكيل الموظف' : 'وكيل الخصم'}</label><input id="cs-opplaw" className="input" maxLength={200} value={f.opponent_lawyer || ''} onChange={e => set('opponent_lawyer', e.target.value)} /></div>
                <div className="field">
                  <label htmlFor="cs-role">صفة موكلنا</label>
                  <select id="cs-role" className="input" value={f.client_role} onChange={e => set('client_role', e.target.value as ClientRole)}>
                    {Object.entries(CLIENT_ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
            </details>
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

function Phone({ value, onChange }: { value: string | null | undefined; onChange: (v: string) => void }) {
  return <div className="field"><label htmlFor="cs-phone">الهاتف</label><input id="cs-phone" type="tel" inputMode="tel" dir="ltr" className="input num" maxLength={30} value={value || ''} onChange={e => onChange(e.target.value)} /></div>
}
