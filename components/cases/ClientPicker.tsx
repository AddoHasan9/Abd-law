'use client'
/** الموكل: شركة من النظام، أو شركة تُكتب كتابة، أو شخص */
import type { ClientKind } from '@/lib/cases/model'

export type ClientSource = 'mine' | 'typed' | 'person'
export interface ClientValue { client_name: string; client_kind: ClientKind; company_id: string | null }
const SOURCES: [ClientSource, string][] = [['typed', 'شركة أكتبها'], ['mine', 'من شركاتي بالنظام'], ['person', 'شخص']]

interface Props { source: ClientSource; onSource: (s: ClientSource) => void; value: ClientValue; onChange: (v: ClientValue) => void; companies: { id: string; name: string }[]; label: string }

export default function ClientPicker({ source, onSource, value, onChange, companies, label }: Props) {
  const pickSource = (s: ClientSource) => {
    if (s === source) return
    onSource(s)
    onChange({ client_name: '', client_kind: s === 'person' ? 'person' : 'company', company_id: null })
  }
  return (
    <div className="field">
      <label htmlFor="cs-client">{label} <span className="tk-req">*</span></label>
      <div className="tk-chips" role="group" aria-label="نوع الموكل">
        {SOURCES.map(([v, l]) => <button key={v} type="button" aria-pressed={source === v} className={`tk-chip${source === v ? ' on' : ''}`} onClick={() => pickSource(v)}>{l}</button>)}
      </div>
      {source === 'mine' ? (
        <select id="cs-client" className="input" required value={value.company_id || ''}
          onChange={e => onChange({ client_kind: 'company', company_id: e.target.value || null, client_name: companies.find(c => c.id === e.target.value)?.name || '' })}>
          <option value="">اختر الشركة</option>
          {/* قبل وصول القائمة تبقى الشركة المحفوظة ظاهرة */}
          {value.company_id && !companies.some(c => c.id === value.company_id) && <option value={value.company_id}>{value.client_name}</option>}
          {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      ) : (
        <input id="cs-client" className="input" required maxLength={200} value={value.client_name} onChange={e => onChange({ ...value, client_name: e.target.value })} placeholder={source === 'person' ? 'اسم الشخص' : 'اسم الشركة'} />
      )}
    </div>
  )
}
