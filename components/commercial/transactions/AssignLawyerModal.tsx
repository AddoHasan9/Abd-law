'use client'

/** تعيين المحامي المسؤول */
import type { Dispatch, SetStateAction } from 'react'
import { Portal } from '@/components/ui/Portal'
import type { TransactionFull } from '@/types/database'

interface Props {
  setAssignLawyerTx: Dispatch<SetStateAction<TransactionFull | null>>
  assignLawyerTx: TransactionFull
  lawyerList: { id: string; name: string; }[]
  handleAssignLawyer: (txId: string, lawyerId: string | null, lawyerName: string | null, companyId?: string | null) => Promise<void>
}

export default function AssignLawyerModal({ setAssignLawyerTx, assignLawyerTx, lawyerList, handleAssignLawyer }: Props) {
  return (
    <Portal>
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'color-mix(in srgb, var(--text) 55%, transparent)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          color: 'var(--text)',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '420px',
          padding: '24px',
          boxShadow: 'var(--shadow-3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
            تعيين المحامي المكلف
          </h3>
          <button
            type="button"
            onClick={() => setAssignLawyerTx(null)}
            style={{ border: 'none', background: 'none', fontSize: '18px', color: 'var(--text-3)', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-2)' }}>
            اختر المحامي المكلف بهذه المعاملة:
          </label>
          <select
            id="assign-lawyer-select"
            className="input"
            defaultValue={assignLawyerTx.lawyer_id || ''}
            style={{ width: '100%', padding: '10px', borderRadius: '8px' }}
          >
            <option value="">غير معيّن (إلغاء التكليف)</option>
            {lawyerList.map(l => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
            <button
              type="button"
              onClick={() => setAssignLawyerTx(null)}
              className="btn btn-quiet"
              style={{ padding: '8px 16px', borderRadius: '8px' }}
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => {
                const sel = document.getElementById('assign-lawyer-select') as HTMLSelectElement
                const selectedId = sel?.value || null
                const selectedOpt = sel?.options[sel.selectedIndex]
                const selectedName = selectedId ? selectedOpt?.text || null : null
                handleAssignLawyer(assignLawyerTx.id, selectedId, selectedName, assignLawyerTx.company_id)
                setAssignLawyerTx(null)
              }}
              className="btn btn-primary"
              style={{ padding: '8px 18px', borderRadius: '8px', fontWeight: 600 }}
            >
              حفظ التعيين
            </button>
          </div>
        </div>
      </div>
    </div>
    </Portal>
  )
}
