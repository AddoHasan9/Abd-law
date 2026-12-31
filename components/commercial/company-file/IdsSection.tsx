'use client'

/** هويات الشركة وحالاتها */
import { formatDate } from '@/lib/constants'
import type { CompanyIDRecord } from '@/types/database'

export const ALL_ID_TYPES: Array<{ type: 'importer_id' | 'tax_id' | 'planning_id' | 'chamber_id'; label: string; tagClass: string }> = [
  { type: 'tax_id', label: 'هوية ضريبية', tagClass: 'tag-cat-green' },
  { type: 'chamber_id', label: 'هوية الغرفة التجارية', tagClass: 'tag-cat-orange' },
  { type: 'importer_id', label: 'هوية مستورد', tagClass: 'tag-cat-blue' },
  { type: 'planning_id', label: 'هوية التخطيط', tagClass: 'tag-cat-amber' },
]

interface Props {
  canManageIDs: boolean
  openIDModal: (type: "importer_id" | "tax_id" | "planning_id" | "chamber_id", record?: CompanyIDRecord) => void
  ids: CompanyIDRecord[]
  activeManagerName: string
  canRenewIDs: boolean
}

export default function IdsSection({ canManageIDs, openIDModal, ids, activeManagerName, canRenewIDs }: Props) {
  return (
    <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', color: 'var(--accent)', fontWeight: 700 }}>هويات ورخص الشركة</h3>
        {canManageIDs && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={() => openIDModal('importer_id')} className="btn btn-primary" style={{ fontSize: 'var(--fs-1)', padding: '4px 8px' }}>هوية مستورد</button>
            <button type="button" onClick={() => openIDModal('tax_id')} className="btn btn-primary" style={{ fontSize: 'var(--fs-1)', padding: '4px 8px' }}>هوية ضريبية</button>
            <button type="button" onClick={() => openIDModal('chamber_id')} className="btn btn-go" style={{ fontSize: 'var(--fs-1)', padding: '4px 8px' }}>غرفة تجارة</button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
        {ALL_ID_TYPES.map(cat => {
          const idRec = ids.find(x => x.id_type === cat.type)

          if (!idRec) {
            return (
              <div key={cat.type} style={{ padding: '16px', background: 'var(--surface-2)', border: '1px dashed var(--line-soft)', borderRadius: 'var(--r-sm)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className={`tag ${cat.tagClass}`} style={{ fontWeight: 500 }}>{cat.label}</span>
                  <span className="tag tag-gray" style={{ fontSize: 'var(--fs-1)' }}>غير صادرة بعد</span>
                </div>
                <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)', marginTop: '4px' }}>
                  لم يتم إصدار {cat.label} لهذه الشركة حتى الآن.
                </div>
                {canManageIDs && (
                  <button
                    type="button"
                    onClick={() => openIDModal(cat.type)}
                    className="btn btn-ghost"
                    style={{ fontSize: 'var(--fs-1)', padding: '4px 8px', alignSelf: 'flex-start', marginTop: '4px', color: 'var(--accent)' }}
                  >
                    + بدء إصدار {cat.label}
                  </button>
                )}
              </div>
            )
          }

          const isExpired = idRec.expiry_date && new Date(idRec.expiry_date) < new Date()

          return (
            <div key={cat.type} style={{ padding: '16px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-sm)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className={`tag ${cat.tagClass}`} style={{ fontWeight: 500 }}>{cat.label}</span>
                <span className={`tag ${isExpired ? 'tag-bad' : 'tag-ok'}`} style={{ fontSize: 'var(--fs-1)' }}>
                  {isExpired ? 'منتهية' : 'نشطة ✓'}
                </span>
              </div>

              <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)', marginTop: '4px' }}>
                رقم الهوية: {idRec.id_number || '—'}
              </div>

              <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)' }}>
                المدير المفوض: {idRec.manager_name || activeManagerName}
              </div>

              {idRec.grade && (
                <div style={{ fontSize: 'var(--fs-1)', color: 'var(--accent)', fontWeight: 500 }}>
                  الدرجة: درجة {idRec.grade}
                </div>
              )}

              <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                الإصدار: {formatDate(idRec.issue_date)} | الانتهاء: {formatDate(idRec.expiry_date)}
              </div>

              {canRenewIDs && (
                <button
                  type="button"
                  onClick={() => openIDModal(cat.type, idRec)}
                  style={{ marginTop: '4px', border: 'none', background: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 'var(--fs-1)', fontWeight: 500, textAlign: 'right', padding: 0 }}
                >
                  تعديل بيانات الهوية ←
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
