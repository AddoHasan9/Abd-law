'use client'

/** تبويب التحاسب الضريبي */
import { Icon } from '@/components/ui/Icon'
import type { TaxAssessment } from '@/types/database'

interface Props {
  taxAssessments: TaxAssessment[]
}

export default function CompanyTaxTab({ taxAssessments }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '6px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--text)' }}>
            التحاسب الضريبي وبراءة الذمة للشركة ({taxAssessments.length} ملفات)
          </h4>
          <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>
            متابعة التحاسب السنوي عن العقود والاستيرادات في الهيئة العامة للضرائب
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href="/commercial/tax-assessment"
            className="btn btn-primary"
            style={{ fontSize: '12.5px', padding: '6px 14px', fontWeight: 700, textDecoration: 'none' }}
          >
            <span>فتح قسم التحاسب الضريبي ←</span>
          </a>
        </div>
      </div>

      {taxAssessments.length === 0 ? (
        <div
          style={{
            padding: '30px 20px',
            background: 'var(--surface-2)',
            border: '1px solid var(--line-soft)',
            borderRadius: 'var(--r-md)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: 'color-mix(in srgb, var(--accent-fill) 10%, transparent)',
              color: 'var(--warn)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name="scale" />
          </div>
          <div>
            <h4 style={{ fontSize: '15px', fontWeight: 800, margin: '0 0 4px 0' }}>
              لا توجد معاملات تحاسب ضريبي مسجلة لهذه الشركة بعد
            </h4>
            <p style={{ fontSize: '12.5px', color: 'var(--text-3)', margin: 0, maxWidth: '420px', lineHeight: 1.5 }}>
              يمكنك بدء فتح ملف تحاسب ضريبي ومتابعة العقود والاستيرادات وإصدار براءة الذمة الضريبية للشركة مباشرة.
            </p>
          </div>
          <a
            href="/commercial/tax-assessment"
            className="btn btn-go"
            style={{ padding: '6px 18px', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
          >
            <Icon name="plus" />
            <span>إضافة تحاسب ضريبي للشركة</span>
          </a>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
          {taxAssessments.map(t => {
            const isCleared = t.status === 'tax_cleared'
            return (
              <div
                key={t.id}
                style={{
                  padding: '14px',
                  borderRadius: 'var(--r-md)',
                  background: isCleared ? 'color-mix(in srgb, var(--ok-fill) 5%, transparent)' : 'var(--surface-2)',
                  border: isCleared ? '1.5px solid color-mix(in srgb, var(--ok-fill) 35%, transparent)' : '1px solid var(--line-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: '14px', color: 'var(--text)' }} className="num">
                    تحاسب سنة {t.year}
                  </strong>
                  {isCleared ? (
                    <span className="tag tag-ok" style={{ fontSize: '12px', fontWeight: 800 }}>✓ براءة ذمة صادرة</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-accent/15 text-[var(--warn)] border border-accent/30 shadow-[0_0_12px_color-mix(in_srgb,_var(--accent-fill)_15%,_transparent)]">
                      <span className="w-3 h-3 border-2 border-accent/30 border-t-amber-400 rounded-full animate-spin flex-none" />
                      <span>قيد الإجراء والمراجعة</span>
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--text-2)' }}>
                  <div>الفرع الضريبي: <strong>{t.tax_branch || 'الفرع المختص'}</strong></div>
                  {t.tax_file_number && <div>رقم الإضبارة: <strong className="num text-[var(--accent)]">{t.tax_file_number}</strong></div>}
                  {t.assigned_lawyer_name && <div>المحامي المكلف: <span>{t.assigned_lawyer_name}</span></div>}
                  {t.contracts_info && <div>عقود: <span className="text-[var(--warn)]">{t.contracts_info}</span></div>}
                  {t.imports_info && <div>استيرادات: <span className="text-text3">{t.imports_info}</span></div>}
                  {t.clearance_letter_no && (
                    <div style={{ marginTop: '4px', padding: '6px 8px', borderRadius: '6px', background: 'color-mix(in srgb, var(--ok-fill) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ok-fill) 20%, transparent)', fontSize: '12px', color: 'var(--ok)' }}>
                      كتاب براءة الذمة: <strong className="num">{t.clearance_letter_no}</strong>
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
