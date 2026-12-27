'use client'
/** جدول الشركاء والمساهمين مع حساب الأسهم والنسب — مشترك بين التأسيس وملف الشركة وإضافة شركة قائمة */
import { Icon } from '@/components/ui/Icon'
import { formatNumberWithCommas } from '@/lib/constants'
import { addRow, removeRow, totals, updateRow, type ShareholderRow } from '@/lib/shareholders'

interface Props { rows: ShareholderRow[]; capital: string; onChange: (rows: ShareholderRow[]) => void; idPrefix: string; requireNames?: boolean }

export default function ShareholdersEditor({ rows, capital, onChange, idPrefix, requireNames = false }: Props) {
  const set = (id: string, field: Exclude<keyof ShareholderRow, 'id'>) => (e: React.ChangeEvent<HTMLInputElement>) => onChange(updateRow(rows, capital, id, field, e.target.value))
  const t = totals(rows, capital)
  return (
    <section className="shx" aria-label="الشركاء والمساهمون">
      <div className="shx-head">
        <h4><Icon name="users" /> الشركاء والمساهمون <span className="num">({rows.length})</span></h4>
        <button type="button" onClick={() => onChange(addRow(rows, capital))} className="btn btn-ghost btn-sm"><Icon name="plus" /> شريك آخر</button>
      </div>

      {rows.map((r, i) => {
        const id = (f: string) => `${idPrefix}-${f}-${r.id}`
        return (
          <div key={r.id} className="shx-row">
            <div className="field">
              <label htmlFor={id('name')}><i className="num">{i + 1}</i> اسم الشريك</label>
              <input id={id('name')} className="input" autoComplete="off" value={r.name} onChange={set(r.id, 'name')} placeholder="الاسم الثلاثي" required={requireNames} />
            </div>
            <div className="field">
              <label htmlFor={id('phone')}>الهاتف</label>
              <input id={id('phone')} className="input num" inputMode="tel" autoComplete="off" value={r.phone} onChange={set(r.id, 'phone')} placeholder="0770XXXXXXX" />
            </div>
            <div className="field">
              <label htmlFor={id('amount')}>الأسهم (د.ع)</label>
              <input id={id('amount')} className="input num" inputMode="numeric" autoComplete="off" value={r.share_amount} onChange={set(r.id, 'share_amount')} placeholder="25,000,000" />
            </div>
            <div className="field">
              <label htmlFor={id('pct')}>النسبة %</label>
              <input id={id('pct')} className="input num" inputMode="decimal" autoComplete="off" value={r.share_percentage} onChange={set(r.id, 'share_percentage')} placeholder="50" />
            </div>
            {rows.length > 1 && <button type="button" className="icon-btn shx-del" aria-label={`حذف الشريك ${r.name || i + 1}`} onClick={() => onChange(removeRow(rows, capital, r.id))}><Icon name="x" /></button>}
          </div>
        )
      })}

      <div className={`shx-sum${t.matched ? ' is-ok' : t.over ? ' is-bad' : ''}`} role="status">
        <span>رأس المال <b className="num">{capital || '0'}</b> د.ع</span>
        <span>الموزع <b className="num">{formatNumberWithCommas(t.shares) || '0'}</b> د.ع <b className="num">({t.pct}%)</b></span>
        <span className={`tag ${t.matched ? 'tag-ok' : t.over ? 'tag-bad' : 'tag-warn'}`}>{t.matched ? 'التوزيع مكتمل' : t.over ? 'النسب تتجاوز 100%' : `المتبقي ${t.remainingPct}%`}</span>
      </div>
    </section>
  )
}
