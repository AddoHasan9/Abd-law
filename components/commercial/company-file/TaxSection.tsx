'use client'

/** التحاسب الضريبي للشركة */
import Link from 'next/link'
import { formatDate } from '@/lib/constants'
import { Icon } from '@/components/ui/Icon'
import type { TaxAssessment } from '@/types/database'

interface Props {
  taxAssessments: TaxAssessment[]
}

export default function TaxSection({ taxAssessments }: Props) {
  return (
    <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="material-symbols-outlined text-xl text-[var(--warn)]">receipt_long</span>
          <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', color: 'var(--accent)', fontWeight: 700 }}>التحاسب الضريبي وبراءة الذمة ({taxAssessments.length})</h3>
        </div>
        <Link
          href="/commercial/tax-assessment"
          className="btn btn-primary"
          style={{ fontSize: 'var(--fs-1)', padding: '4px 12px', fontWeight: 500 }}
        >
          <span>فتح قسم التحاسب الضريبي ←</span>
        </Link>
      </div>

      {taxAssessments.length === 0 ? (
        <div style={{ padding: '24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', background: 'var(--surface-2)', borderRadius: 'var(--r-sm)' }}>
          <div style={{ color: 'var(--text-3)', fontSize: 'var(--fs-2)' }}>
            لم يتم تسجيل أي معاملة تحاسب ضريبي لهذه الشركة بعد في الهيئة العامة للضرائب.
          </div>
          <Link
            href="/commercial/tax-assessment"
            className="btn btn-go"
            style={{ padding: '8px 16px', fontSize: 'var(--fs-1)', fontWeight: 500 }}
          >
            <Icon name="plus" />
            <span>إضافة تحاسب ضريبي للشركة</span>
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
          {taxAssessments.map(t => {
            const isCleared = t.status === 'tax_cleared'
            return (
              <div
                key={t.id}
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--line-soft)',
                  borderRadius: 'var(--r-sm)',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="num" style={{ fontSize: 'var(--fs-4)', fontWeight: 700, color: 'var(--text)' }}>
                    تحاسب سنة {t.year}
                  </span>
                  {isCleared ? (
                    <span className="badge-completed">✓ براءة ذمة</span>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full text-xs font-medium bg-accent/15 text-[var(--warn)] border border-accent/30">
                      <span className="w-2.5 h-2.5 border-1.5 border-accent/40 border-t-amber-400 rounded-full animate-spin" />
                      <span>قيد الإجراء</span>
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div>الفرع الضريبي: <strong style={{ color: 'var(--text)' }}>{t.tax_branch || 'الفرع المختص'}</strong></div>
                  {t.tax_file_number && <div>رقم الإضبارة: <strong className="num text-[var(--accent)]">{t.tax_file_number}</strong></div>}
                  {t.assigned_lawyer_name && <div>المحامي المكلف: <span>{t.assigned_lawyer_name}</span></div>}
                  {t.tx_start_date && <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>بدء المهمة: <span className="num">{formatDate(t.tx_start_date)}</span></div>}
                  {t.contracts_info && <div>عقود خاضعة: <span className="text-[var(--warn)]">{t.contracts_info}</span></div>}
                  {t.imports_info && <div>استيرادات: <span className="text-text3">{t.imports_info}</span></div>}
                  {t.clearance_letter_no && (
                    <div style={{ marginTop: '4px', padding: '8px 8px', borderRadius: 'var(--r-xs)', background: 'color-mix(in srgb, var(--ok-fill) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ok-fill) 20%, transparent)', fontSize: 'var(--fs-1)', color: 'var(--ok)' }}>
                      كتاب براءة الذمة: <strong className="num">{t.clearance_letter_no}</strong> ({formatDate(t.clearance_date)})
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
