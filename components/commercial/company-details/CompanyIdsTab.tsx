'use client'

/** تبويب الهويات: الهويات الأربع وحالة كل واحدة */
import type { Dispatch, SetStateAction } from 'react'
import { Mi } from '@/components/ui/Mi'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import { Icon } from '@/components/ui/Icon'
import { deleteCompanyIDAction, type CompanyIDRecord } from '@/app/(app)/commercial/ids/actions'
import type { CompanyWithWorkflow } from '@/types/database'

interface Props {
  canManageIDs: boolean
  setEditingIDRecord: Dispatch<SetStateAction<CompanyIDRecord | null>>
  setIdModalType: Dispatch<SetStateAction<"importer_id" | "tax_id" | "planning_id" | "chamber_id">>
  setIsAddIDModalOpen: Dispatch<SetStateAction<boolean>>
  company: CompanyWithWorkflow
  idLoading: boolean
  companyIDs: CompanyIDRecord[]
  canRenewIDs: boolean
  canDeleteIDs: boolean
  loadCompanyIDs: () => Promise<void>
}

export default function CompanyIdsTab({ canManageIDs, setEditingIDRecord, setIdModalType, setIsAddIDModalOpen, company, idLoading, companyIDs, canRenewIDs, canDeleteIDs, loadCompanyIDs }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '8px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700, color: 'var(--text)' }}>
            هويات وترخيصات الشركة (4 هويات أساسية)
          </h4>
          <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
            متابعة دورة حياة إصدار وتجديد هويات الغرفة التجارية، الضريبة، المستورد، والتخطيط
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {canManageIDs && (
            <button
              type="button"
              onClick={() => {
                setEditingIDRecord(null)
                setIdModalType('chamber_id')
                setIsAddIDModalOpen(true)
              }}
              className="btn btn-primary"
              style={{ fontSize: 'var(--fs-2)', padding: '8px 16px', fontWeight: 500 }}
            >
              <Icon name="plus" />
              <span>إصدار هوية جديدة</span>
            </button>
          )}

          <a
            href={`/commercial/ids?companyId=${company.id}`}
            className="btn btn-ghost"
            style={{ fontSize: 'var(--fs-2)', padding: '8px 16px', textDecoration: 'none', border: '1px solid var(--line-soft)', fontWeight: 500 }}
          >
            <span>فتح مساحة عمل الهويات</span>
          </a>
        </div>
      </div>

      {idLoading ? (
        <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-3)' }}>جاري تحميل هويات الشركة...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
          {[
            { type: 'chamber_id', title: 'هوية الغرفة التجارية', icon: 'badge', desc: 'التصنيف والدرجة المعتمدة في غرفة التجارة' },
            { type: 'tax_id', title: 'الهوية الضريبية', icon: 'doc', desc: 'الرقم الضريبي والتحاسب لدى هيئة الضرائب' },
            { type: 'importer_id', title: 'هوية مستورد', icon: 'brief', desc: 'إجازة الاستيراد والتخليص الجمركي' },
            { type: 'planning_id', title: 'هوية وزارة التخطيط', icon: 'build', desc: 'تصنيف وتأهيل الشركات للمقاولات والمناقصات' },
          ].map(cat => {
            const rec = companyIDs.find(x => x.id_type === cat.type)
            const isDone = Boolean(rec && rec.status === 'done' && (rec.id_number || rec.issue_date))
            const isLacks = Boolean(rec && rec.status === 'lacks')
            const isPaused = Boolean(rec && rec.status === 'paused')
            const isInProgress = Boolean(rec && !isDone && !isLacks && !isPaused)

            return (
              <div
                key={cat.type}
                style={{
                  padding: '16px',
                  borderRadius: 'var(--r-lg)',
                  background: isDone
                    ? 'color-mix(in srgb, var(--ok-fill) 6%, transparent)'
                    : isLacks
                    ? 'color-mix(in srgb, var(--bad-fill) 6%, transparent)'
                    : isPaused
                    ? 'color-mix(in srgb, var(--text-3) 6%, transparent)'
                    : isInProgress
                    ? 'color-mix(in srgb, var(--accent-fill) 6%, transparent)'
                    : 'var(--surface-2)',
                  border: isDone
                    ? '1.5px solid color-mix(in srgb, var(--ok-fill) 45%, transparent)'
                    : isLacks
                    ? '1.5px solid color-mix(in srgb, var(--bad-fill) 45%, transparent)'
                    : isPaused
                    ? '1.5px solid color-mix(in srgb, var(--text-3) 45%, transparent)'
                    : isInProgress
                    ? '1.5px solid color-mix(in srgb, var(--accent-fill) 55%, transparent)'
                    : '1.5px solid var(--border)',
                  boxShadow: 'var(--sh-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: 'var(--r-sm)', background: 'var(--tile)', display: 'grid', placeItems: 'center' }}>
                      <Icon name={cat.icon as 'badge' | 'doc' | 'brief' | 'build'} style={{ width: '16px', height: '16px', color: 'var(--accent)' }} />
                    </div>
                    <strong style={{ fontSize: 'var(--fs-3)', color: 'var(--text)' }}>{cat.title}</strong>
                  </div>

                  {isDone ? (
                    <span className="tag tag-ok" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>مكتملة ومُصدرة</span>
                  ) : isLacks ? (
                    <span className="tag tag-bad" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}><Mi n="warning" />بها نواقص</span>
                  ) : isPaused ? (
                    <span className="tag tag-gray" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}><Mi n="pause_circle" />متوقفة مؤقتاً</span>
                  ) : isInProgress ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-accent/15 text-[var(--warn)] border border-accent/30 shadow-card">
                      <span className="w-3.5 h-3.5 border-2 border-accent/40 border-t-amber-400 rounded-full animate-spin flex-none" />
                      <span>قيد الإصدار</span>
                    </span>
                  ) : (
                    <span className="tag tag-gray" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>● غير مُصدرة</span>
                  )}
                </div>

                {rec ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fs-2)', color: 'var(--text-2)', background: 'var(--surface-3)', padding: '12px 12px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)' }}>
                    {rec.id_number ? (
                      <div>رقم الهوية: <strong className="num text-[var(--accent)]">{rec.id_number}</strong></div>
                    ) : null}
                    {rec.grade && cat.type === 'chamber_id' ? (
                      <div>الدرجة: <strong style={{ color: 'var(--accent)' }}>درجة {rec.grade}</strong></div>
                    ) : null}
                    {rec.manager_name ? (
                      <div>المدير المفوض: <span>{rec.manager_name}</span></div>
                    ) : null}
                    {rec.tx_start_date ? (
                      <div>بدء المعاملة: <span className="num">{rec.tx_start_date}</span></div>
                    ) : null}
                    <div>
                      {isDone ? (
                        <span>الإصدار: <strong className="num">{rec.issue_date || '—'}</strong> | الانتهاء: <strong className="num">{rec.expiry_date || '—'}</strong></span>
                      ) : isLacks ? (
                        <span style={{ color: 'var(--bad)', fontWeight: 500 }}>توجد نواقص أو متطلبات متبقية {rec.notes ? `(${rec.notes})` : ''}</span>
                      ) : isPaused ? (
                        <span style={{ color: 'var(--text-3)', fontWeight: 500 }}>المعاملة معلقة / متوقفة مؤقتاً</span>
                      ) : (
                        <span style={{ color: 'var(--warn)', fontWeight: 500 }}>المعاملة قيد الإجراء الحكومي</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ background: 'var(--surface-3)', padding: '12px 12px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)' }}>
                    <p style={{ margin: 0, fontSize: 'var(--fs-1)', color: 'var(--text-3)', lineHeight: 1.5 }}>
                      {cat.desc}
                    </p>
                  </div>
                )}

                <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--line-soft)', display: 'flex', gap: '8px' }}>
                  {rec ? (
                    <>
                      {canRenewIDs && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIDRecord(rec)
                            setIdModalType(rec.id_type)
                            setIsAddIDModalOpen(true)
                          }}
                          className={isInProgress ? 'btn btn-go' : 'btn btn-ghost'}
                          style={{ flex: 1, fontSize: 'var(--fs-1)', padding: '8px 12px', borderRadius: 'var(--r-sm)' }}
                        >
                          {isInProgress ? 'إكمال وتثبيت الهوية' : 'تعديل / تجديد'}
                        </button>
                      )}
                      {canDeleteIDs && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (await confirmAction({ title: `حذف هوية «${cat.title}»`, tone: 'danger' })) {
                              await runAction(deleteCompanyIDAction(rec.id), 'نافذة تفاصيل الشركة · الحذف')
                              loadCompanyIDs()
                            }
                          }}
                          className="btn btn-ghost"
                          style={{ fontSize: 'var(--fs-1)', padding: '8px 12px', color: 'var(--bad)', borderRadius: 'var(--r-sm)' }}
                          title="حذف الهوية"
                        >
                          <Icon name="x" />
                        </button>
                      )}
                    </>
                  ) : (
                    canManageIDs && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIDRecord(null)
                          setIdModalType(cat.type as 'importer_id' | 'tax_id' | 'planning_id' | 'chamber_id')
                          setIsAddIDModalOpen(true)
                        }}
                        className="btn btn-primary"
                        style={{ flex: 1, fontSize: 'var(--fs-2)', padding: '8px 12px', borderRadius: 'var(--r-sm)', fontWeight: 500 }}
                      >
                        + بدء إصدار الهوية
                      </button>
                    )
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
