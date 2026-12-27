'use client'
import { SESSION_PURPOSES, type SessionInput } from '@/lib/cases/model'

export const emptySession: SessionInput = { date: '', time: '', purpose: '', remind_before: 1440 }
const REMIND: { value: number | null; label: string }[] = [
  { value: 1440, label: 'قبل يوم' }, { value: 2880, label: 'قبل يومين' }, { value: 4320, label: 'قبل 3 أيام' },
  { value: 60, label: 'قبل ساعة' }, { value: null, label: 'بدون تنبيه' },
]

/** حقول موعد الجلسة — مشتركة بين إضافة الدعوى وتسجيل النتيجة وإضافة جلسة */
export default function SessionFields({ value, onChange, idPrefix, required = false }: { value: SessionInput; onChange: (s: SessionInput) => void; idPrefix: string; required?: boolean }) {
  const set = (patch: Partial<SessionInput>) => onChange({ ...value, ...patch })
  return (
    <div className="cs-grid">
      <div className="field">
        <label htmlFor={`${idPrefix}-date`}>التاريخ {required && <span className="tk-req">*</span>}</label>
        <input id={`${idPrefix}-date`} type="date" className="input" required={required} value={value.date} onChange={e => set({ date: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-time`}>الوقت</label>
        <input id={`${idPrefix}-time`} type="time" className="input" value={value.time || ''} disabled={!value.date} onChange={e => set({ time: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-purpose`}>المطلوب فيها</label>
        <input id={`${idPrefix}-purpose`} className="input" list={`${idPrefix}-purposes`} maxLength={300} value={value.purpose || ''} disabled={!value.date} onChange={e => set({ purpose: e.target.value })} placeholder="مثلاً: تقديم لائحة" />
        <datalist id={`${idPrefix}-purposes`}>{SESSION_PURPOSES.map(p => <option key={p} value={p} />)}</datalist>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-remind`}>التنبيه</label>
        <select id={`${idPrefix}-remind`} className="input" value={value.remind_before ?? ''} disabled={!value.date} onChange={e => set({ remind_before: e.target.value === '' ? null : Number(e.target.value) })}>
          {REMIND.map(r => <option key={String(r.value)} value={r.value ?? ''}>{r.label}</option>)}
        </select>
      </div>
    </div>
  )
}
