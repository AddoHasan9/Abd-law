'use client'

/** تعيين المحامي المسؤول */
import type { Dispatch, SetStateAction } from 'react'
import { Portal } from '@/components/ui/Portal'
import type { TransactionFull } from '@/types/database'
import { Icon } from '@/components/ui/Icon'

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
          borderRadius: 'var(--r-lg)',
          width: '100%',
          maxWidth: '420px',
          padding: '24px',
          boxShadow: 'var(--sh-modal)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h3 style={{ fontSize: 'var(--fs-4)', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
            تعيين المحامي المكلف
          </h3>
          <button
            type="button"
            onClick={() => setAssignLawyerTx(null)}
            style={{ border: 'none', background: 'none', fontSize: 'var(--fs-5)', color: 'var(--text-3)', cursor: 'pointer' }}
          >
            <Icon name="x" />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text-2)' }}>
            اختر المحامي المكلف بهذه المعاملة:
          </label>
          <select
            id="assign-lawyer-select"
            className="input"
            defaultValue={assignLawyerTx.lawyer_id || ''}
            style={{ width: '100%', padding: '12px', borderRadius: 'var(--r-sm)' }}
          >
            <option value="">غير معيّن (إلغاء التكليف)</option>
            {lawyerList.map(l => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
            <button
              type="button"
              onClick={() => setAssignLawyerTx(null)}
              className="btn btn-quiet"
              style={{ padding: '8px 16px', borderRadius: 'var(--r-sm)' }}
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
              style={{ padding: '8px 16px', borderRadius: 'var(--r-sm)', fontWeight: 500 }}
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
