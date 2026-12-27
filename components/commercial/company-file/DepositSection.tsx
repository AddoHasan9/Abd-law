'use client'

/** محطات إطلاق الوديعة */
import { Icon } from '@/components/ui/Icon'
import type { CompanyWithWorkflow, DepositStage } from '@/types/database'
import BarcodeUploader from '@/components/commercial/BarcodeUploader'

interface Props {
  deposit: { id: string; started_at: string; deposit_stages: DepositStage[]; } | null
  canCreateDeposit: boolean
  handleReleaseDeposit: () => Promise<void>
  isDepositReleased: boolean | undefined
  company: CompanyWithWorkflow
  canReleaseDeposit: boolean
  loading: boolean
  handleBarcodeUpload: (stageId: string, file: File) => Promise<void>
  handleToggleDepositStage: (stageId: string, newState: "done" | "idle") => Promise<void>
}

export default function DepositSection({ deposit, canCreateDeposit, handleReleaseDeposit, isDepositReleased, company, canReleaseDeposit, loading, handleBarcodeUpload, handleToggleDepositStage }: Props) {
  return (
    <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--accent)', fontWeight: 800 }}>4. مسار إطلاق الوديعة والمحطات الأربع الإلزامية</h3>
        {!deposit && canCreateDeposit && (
          <button type="button" onClick={handleReleaseDeposit} className="btn btn-go" style={{ padding: '4px 12px', fontSize: '12px' }}>
            <Icon name="vault" />
            <span>إطلاق مسار الوديعة الآن</span>
          </button>
        )}
      </div>

      {deposit ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {isDepositReleased && (
            <div style={{ padding: '12px 16px', background: 'var(--ok-soft)', border: '1px solid var(--ok)', borderRadius: 'var(--r-md)', color: 'var(--ok)', fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="check" />
                <span>تم إطلاق الوديعة بنجاح واستكمال رفع الباركود والمحطات الأربع</span>
              </div>
              {company.deposit_released_at && (
                <span className="tag tag-ok" style={{ fontSize: '11px', fontWeight: 700 }}>
                  تاريخ إطلاق الوديعة: {company.deposit_released_at.slice(0, 10)}
                </span>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {(deposit.deposit_stages || []).map(st => {
              const isDone = st.state === 'done'
              const isBarcode = st.stage_key === 'barcode'
              return (
                <div key={st.id} style={{ padding: '12px', background: isDone ? 'var(--ok-soft)' : 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px' }}>{st.label}</span>
                    <span className={`tag ${isDone ? 'tag-ok' : 'tag-warn'}`}>{isDone ? 'مكتملة ✓' : 'انتظار'}</span>
                  </div>

                  {isBarcode && (
                    <div style={{ marginTop: '4px' }}>
                      <BarcodeUploader
                        stageId={st.id}
                        companyId={company.id}
                        initialBarcodeUrl={st.notes || company.barcode_url || null}
                        disabled={!canReleaseDeposit || loading}
                        onUpload={async (stageId, companyId, file) => {
                          await handleBarcodeUpload(stageId, file)
                        }}
                      />
                    </div>
                  )}

                  {!isBarcode && canReleaseDeposit && (
                    <button type="button" onClick={() => handleToggleDepositStage(st.id, isDone ? 'idle' : 'done')} className="btn btn-ghost" style={{ fontSize: '11px', padding: '2px 6px', alignSelf: 'flex-start' }}>
                      {isDone ? 'تراجع' : 'تأكيد الإكتمال'}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div style={{ padding: '16px', color: 'var(--text-3)', textAlign: 'center', fontSize: '13px' }}>
          لم يتم بدء مسار إطلاق الوديعة لهذه الشركة بعد.
        </div>
      )}
    </div>
  )
}
