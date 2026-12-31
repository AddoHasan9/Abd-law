'use client'

/** تبويب التحاسب الضريبي */
import { Icon } from '@/components/ui/Icon'
import type { TaxAssessment } from '@/types/database'

interface Props {
  taxAssessments: TaxAssessment[]
}

export default function CompanyTaxTab({ taxAssessments }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '8px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700, color: 'var(--text)' }}>
            التحاسب الضريبي وبراءة الذمة للشركة ({taxAssessments.length} ملفات)
          </h4>
          <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
            متابعة التحاسب السنوي عن العقود والاستيرادات في الهيئة العامة للضرائب
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href="/commercial/tax-assessment"
            className="btn btn-primary"
            style={{ fontSize: 'var(--fs-2)', padding: '8px 16px', fontWeight: 500, textDecoration: 'none' }}
          >
            <span>فتح قسم التحاسب الضريبي ←</span>
          </a>
        </div>
      </div>

      {taxAssessments.length === 0 ? (
        <div
          style={{
            padding: '32px 24px',
            background: 'var(--surface-2)',
            border: '1px solid var(--line-soft)',
            borderRadius: 'var(--r-sm)',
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
              borderRadius: 'var(--r-sm)',
              background: 'color-mix(in srgb, var(--accent-fill) 10%, transparent)',
              color: 'var(--warn)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name="scale" />
          </div>
          <div>
            <h4 style={{ fontSize: 'var(--fs-4)', fontWeight: 700, margin: '0 0 4px 0' }}>
              لا توجد معاملات تحاسب ضريبي مسجلة لهذه الشركة بعد
            </h4>
            <p style={{ fontSize: 'var(--fs-2)', color: 'var(--text-3)', margin: 0, maxWidth: '420px', lineHeight: 1.5 }}>
              يمكنك بدء فتح ملف تحاسب ضريبي ومتابعة العقود والاستيرادات وإصدار براءة الذمة الضريبية للشركة مباشرة.
            </p>
          </div>
          <a
            href="/commercial/tax-assessment"
            className="btn btn-go"
            style={{ padding: '8px 16px', fontSize: 'var(--fs-1)', fontWeight: 500, textDecoration: 'none' }}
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
                  padding: '16px',
                  borderRadius: 'var(--r-sm)',
                  background: isCleared ? 'color-mix(in srgb, var(--ok-fill) 5%, transparent)' : 'var(--surface-2)',
                  border: isCleared ? '1.5px solid color-mix(in srgb, var(--ok-fill) 35%, transparent)' : '1px solid var(--line-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: 'var(--fs-3)', color: 'var(--text)' }} className="num">
                    تحاسب سنة {t.year}
                  </strong>
                  {isCleared ? (
                    <span className="tag tag-ok" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>✓ براءة ذمة صادرة</span>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-accent/15 text-[var(--warn)] border border-accent/30 ">
                      <span className="w-3 h-3 border-2 border-accent/30 border-t-amber-400 rounded-full animate-spin flex-none" />
                      <span>قيد الإجراء والمراجعة</span>
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fs-1)', color: 'var(--text-2)' }}>
                  <div>الفرع الضريبي: <strong>{t.tax_branch || 'الفرع المختص'}</strong></div>
                  {t.tax_file_number && <div>رقم الإضبارة: <strong className="num text-[var(--accent)]">{t.tax_file_number}</strong></div>}
                  {t.assigned_lawyer_name && <div>المحامي المكلف: <span>{t.assigned_lawyer_name}</span></div>}
                  {t.contracts_info && <div>عقود: <span className="text-[var(--warn)]">{t.contracts_info}</span></div>}
                  {t.imports_info && <div>استيرادات: <span className="text-text3">{t.imports_info}</span></div>}
                  {t.clearance_letter_no && (
                    <div style={{ marginTop: '4px', padding: '8px 8px', borderRadius: 'var(--r-xs)', background: 'color-mix(in srgb, var(--ok-fill) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ok-fill) 20%, transparent)', fontSize: 'var(--fs-1)', color: 'var(--ok)' }}>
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
