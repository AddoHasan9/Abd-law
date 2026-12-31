'use client'

/** الحسابات الختامية للشركة */
import { Mi } from '@/components/ui/Mi'
import { formatDate } from '@/lib/constants'
import { Icon } from '@/components/ui/Icon'
import type { CompanyWithWorkflow, FinancialStatement } from '@/types/database'

interface Props {
  isFsEnabled: boolean
  isDepositReleased: boolean | undefined
  company: CompanyWithWorkflow
  canEdit: boolean
  loading: boolean
  handleAssignOfficeFS: () => Promise<void>
  financialStatements: FinancialStatement[]
}

export default function FinancialsSection({ isFsEnabled, isDepositReleased, company, canEdit, loading, handleAssignOfficeFS, financialStatements }: Props) {
  return (
    <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', color: 'var(--accent)', fontWeight: 700 }}>الحسابات الختامية والميزانيات السنوية</h3>
        <span className={`tag ${isFsEnabled ? 'tag-ok' : 'tag-gray'}`} style={{ fontWeight: 500 }}>
          {isFsEnabled ? 'الحالة: مكلّف بالميزانيات ✓' : 'الحالة: غير مكلّف'}
        </span>
      </div>

      {!isFsEnabled ? (
        <div style={{ padding: '24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          {!isDepositReleased && company.status !== 'established' && !company.cert_date ? (
            <div style={{ padding: '12px 24px', background: 'color-mix(in srgb, var(--bad-fill) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--bad-fill) 25%, transparent)', borderRadius: 'var(--r-sm)', color: 'var(--bad)', fontSize: 'var(--fs-2)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span><Mi n="block" />الحسابات الختامية ممنوعة ومغلقة للشركات قيد التأسيس (متاحة حصرياً بعد اكتمال التأسيس بالكامل وصدور الشهادة الرسمية)</span>
            </div>
          ) : (
            <>
              <div style={{ color: 'var(--text-3)', fontSize: 'var(--fs-3)' }}>
                لم يتم تكليف المكتب بمتابعة الحسابات الختامية والميزانيات لهذه الشركة بعد.
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={loading}
                  className="btn btn-go"
                  style={{ padding: '8px 24px', fontSize: 'var(--fs-2)', fontWeight: 500 }}
                  onClick={handleAssignOfficeFS}
                >
                  <Icon name="doc" />
                  <span>تكليف المكتب بالحسابات الختامية</span>
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: 'var(--fs-2)', color: 'var(--text-2)', fontWeight: 500 }}>
              الميزانيات المسجلة للشركة ({financialStatements.length} سنوات):
            </span>
            <a
              href={`/commercial/financial-statements?companyId=${company.id}`}
              className="btn btn-primary"
              style={{ fontSize: 'var(--fs-1)', padding: '4px 12px', fontWeight: 500 }}
            >
              <span>فتح في الحسابات الختامية ←</span>
            </a>
          </div>

          {financialStatements.length === 0 ? (
            <div style={{ fontSize: 'var(--fs-2)', color: 'var(--text-3)', padding: '12px', background: 'var(--surface-2)', borderRadius: 'var(--r-sm)' }}>
              <Mi n="hourglass_top" />السنة المالية المستحقة ({new Date().getFullYear() - 1}): قيد المتابعة والتثبيت
            </div>
          ) : (
            financialStatements.map(fs => {
              const hasTax = Boolean(fs.date_submitted_tax || fs.tax_submitted)
              const hasReg = Boolean(fs.date_submitted_registrar || fs.registrar_submitted || fs.date_submitted)
              const isFull = hasTax && hasReg

              return (
                <div key={fs.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: 'var(--fs-2)', padding: '12px 16px', background: 'var(--surface-2)', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Mi n={isFull ? 'check_circle' : hasTax || hasReg ? 'warning' : 'hourglass_top'} />
                      <strong style={{ fontSize: 'var(--fs-3)' }}>السنة المالية {fs.year}</strong>
                    </div>
                    <span className={`tag ${isFull ? 'tag-ok' : hasTax || hasReg ? 'tag-warn' : 'tag-gray'}`} style={{ fontSize: 'var(--fs-1)' }}>
                      {isFull ? 'مكتملة ومسلّمة للدائرتين ✓' : hasTax ? 'مسلّمة للضرائب فقط' : hasReg ? 'مسلّمة للمسجل فقط' : 'قيد الانتظار'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', fontSize: 'var(--fs-1)', color: 'var(--text-2)', background: 'var(--surface)', padding: '8px 12px', borderRadius: 'var(--r-sm)' }}>
                    <div>
                      <span style={{ color: 'var(--text-3)' }}><Mi n="account_balance" />الهيئة العامة للضرائب: </span>
                      <strong style={{ color: hasTax ? 'var(--ok)' : 'var(--warn)' }}>
                        {hasTax ? `✓ تم التسليم (${formatDate(fs.date_submitted_tax || fs.date_submitted || '')})` : 'لم تُسلّم بعد (مهلة 31/7)'}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)' }}><Mi n="domain" />دائرة تسجيل الشركات: </span>
                      <strong style={{ color: hasReg ? 'var(--ok)' : 'var(--warn)' }}>
                        {hasReg ? `✓ تم التسليم (${formatDate(fs.date_submitted_registrar || fs.date_submitted || '')})` : 'لم تُسلّم بعد (مهلة 7/10)'}
                      </strong>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
