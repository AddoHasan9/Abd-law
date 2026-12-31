'use client'

/** المساهمون */
import { formatNumberWithCommas } from '@/lib/constants'
import type { CompanyWithWorkflow } from '@/types/database'

interface Props {
  company: CompanyWithWorkflow
}

export default function ShareholdersSection({ company }: Props) {
  return (
    <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', color: 'var(--accent)', fontWeight: 700 }}>المساهمون والشركاء المؤسسون ({company.shareholders?.length || 0})</h3>
        <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>قيد التأسيس: يُعرض المساهم الرئيسي</span>
      </div>

      {!company.shareholders?.length ? (
        <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 'var(--fs-2)' }}>
          لا يوجد مساهمون مسجلون تفصيلياً بعد لهذه الشركة.
        </div>
      ) : (
        <div className="overflow-x-auto w-full">
          <table className="stackable w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[color:color-mix(in_srgb,var(--surface-2)_80%,transparent)] text-xs text-[var(--text-2)] font-medium">
                <th className="py-3 px-4 text-right">اسم المساهم</th>
                <th className="py-3 px-3 text-center">صفة الشراكة</th>
                <th className="py-3 px-3 text-center">عدد الأسهم (د.ع)</th>
                <th className="py-3 px-3 text-center">النسبة المئوية (%)</th>
                <th className="py-3 px-4 text-center">الجنسية / الهاتف / الملاحظات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-soft)]">
              {company.shareholders.map((sh, idx) => (
                <tr key={sh.id || idx} className="hover:bg-[color:color-mix(in_srgb,var(--accent)_4%,transparent)] transition-colors">
                  <td className="py-3 px-4 font-medium text-ui text-[var(--text)]">
                    <div className="flex items-center gap-2">
                      <span>{sh.name}</span>
                      {idx === 0 && <span className="tag tag-ok !text-xs !py-0.5 !px-2">المساهم الرئيسي ★</span>}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center align-middle font-medium text-[var(--text-2)]">{idx === 0 ? 'مؤسس أول' : 'شريك مساهم'}</td>
                  <td className="py-3 px-3 text-center align-middle font-medium text-[var(--ok)] num">
                    {sh.share_amount ? `${formatNumberWithCommas(sh.share_amount)} د.ع` : '—'}
                  </td>
                  <td className="py-3 px-3 text-center align-middle font-bold text-[var(--accent)] num">
                    {sh.share_percentage !== undefined && sh.share_percentage !== null ? `${sh.share_percentage}%` : '—'}
                  </td>
                  <td className="py-3 px-4 text-center align-middle text-[var(--text-3)]">{sh.nationality || sh.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
