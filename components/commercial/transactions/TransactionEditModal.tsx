'use client'

/** تعديل المعاملة */
import { activeManagerName } from '@/lib/company-manager'
import { useRecordNotice } from '@/components/notices/useRecordNotice'
import { baghdadDay } from '@/lib/date'
import type { useRouter } from 'next/navigation'
import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { showError } from '@/components/ui/ConfirmDialog'
import { TX_TYPES, formatNumberWithCommas } from '@/lib/constants'
import { WORKFLOW_STATUS_LIST } from '@/lib/workflow-status'
import { Icon } from '@/components/ui/Icon'
import { Portal } from '@/components/ui/Portal'
import type { TransactionFull, Company, CompanyWithWorkflow } from '@/types/database'
import { updateTransactionDetailsAction } from '@/app/(app)/commercial/actions'

interface Props {
  setEditTx: Dispatch<SetStateAction<TransactionFull | null>>
  editTx: TransactionFull
  setLocalRows: Dispatch<SetStateAction<TransactionFull[]>>
  companyMap: Map<string, CompanyWithWorkflow>
  triggerToast: (msg: string) => void
  router: ReturnType<typeof useRouter>
  companies: Company[]
  lawyerList: { id: string; name: string; }[]
  handleDelete: (txId: string) => Promise<void>
}

export default function TransactionEditModal({ setEditTx, editTx, setLocalRows, companyMap, triggerToast, router, companies, lawyerList, handleDelete }: Props) {
  // حقلا الاسم والمدير يتبعان الشركة المختارة، حتى لا يُحفظ اسم شركة أو مديرها على شركة أخرى
  const notice = useRecordNotice()
  const [companyId, setCompanyId] = useState(editTx.company_id || '')
  const company = companyMap.get(companyId)
  return (
    <Portal>
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={() => setEditTx(null)} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': 'var(--modal-md, 640px)' } as React.CSSProperties}>
        
        {/* Modal Header */}
        <div className="modal-head">
          <div className="co-ico" style={{ width: '40px', height: '40px', borderRadius: 'var(--r-sm)', background: 'var(--tile)', color: 'var(--on-tile)', display: 'grid', placeItems: 'center' }}>
            <Icon name="doc" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-4)' }}>تعديل وتصحيح بيانات المعاملة</h3>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
              تحديث حالة سير العمل، الشركة المرتبطة، الأتعاب، والمحامي المكلف
            </span>
          </div>
          <button type="button" onClick={() => setEditTx(null)} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={async e => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const company_id = formData.get('company_id')?.toString().trim() || null
            const company_name = formData.get('company_name')?.toString().trim() || null
            const type = formData.get('type')?.toString().trim() || null
            const status = formData.get('status')?.toString().trim() || null
            const priority = formData.get('priority')?.toString().trim() || null
            const tx_date = formData.get('tx_date')?.toString().trim() || null
            const lawyer_id = formData.get('lawyer_id')?.toString().trim() || null
            const lawyerSel = document.getElementById('edit-lawyer-select') as HTMLSelectElement
            const lawyer_name = lawyer_id && lawyerSel ? lawyerSel.options[lawyerSel.selectedIndex]?.text : null
            const manager_name = formData.get('manager_name')?.toString().trim() || null
            const feeRaw = formData.get('fee')?.toString() || '0'
            const fee = parseFloat(feeRaw.replace(/[^0-9.]/g, '')) || null
            const description = formData.get('description')?.toString().trim() || null

            const res = await updateTransactionDetailsAction(editTx.id, {
              company_id,
              company_name,
              type,
              status,
              priority,
              tx_date,
              fee,
              description,
              lawyer_id,
              lawyer_name,
              manager_name,
            })

            if (res.success) {
              toast.success('تم حفظ تعديلات المعاملة')
              notice.send({ kind: 'tx', id: String(res.updatedTx?.id || editTx.id) })
              // تحديث حالة العميل التفاعلية مباشرة حتى يظهر السجل المكتمل بالبيانات الحقيقية
              setLocalRows(prev =>
                prev.map(t => {
                  if (t.id !== editTx.id && t.company_id !== company_id) return t
                  const currentCo = (companyMap.get(company_id || '') || t.companies) as CompanyWithWorkflow | undefined
                  const updatedCo = {
                    ...currentCo,
                    id: company_id || currentCo?.id,
                    name: company_name || currentCo?.name,
                    managers: manager_name ? [{ name: manager_name, active: true }] : currentCo?.managers,
                  } as CompanyWithWorkflow
                  // باقي معاملات الشركة: تتغير بيانات الشركة فقط
                  if (t.id !== editTx.id) return { ...t, companies: updatedCo as unknown as Company } as TransactionFull

                  return {
                    ...t,
                    company_id: company_id || t.company_id,
                    type: type || t.type,
                    priority: (priority as unknown as TransactionFull['priority']) || t.priority,
                    status: (status as unknown as TransactionFull['status']) || t.status,
                    tx_date: tx_date || t.tx_date,
                    fee: fee !== null ? fee : t.fee,
                    description: description !== null ? description : t.description,
                    lawyer_id: lawyer_id || null,
                    profiles: lawyer_name ? ({ id: lawyer_id || '1', name: lawyer_name } as unknown as TransactionFull['profiles']) : null,
                    companies: updatedCo as unknown as Company,
                  } as TransactionFull
                })
              )
              triggerToast('تم تحديث وتصحيح بيانات المعاملة بنجاح')
              setEditTx(null)
              router.refresh()
            } else {
              void showError(res.error || 'فشل التحديث', 'المعاملات التجارية')
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}
        >
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {notice.field}
            {/* 1. الشركة والمرتبط بها + تعديل اسم الشركة */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="field">
                <label>
                  تحديد الشركة <span style={{ color: 'var(--bad)' }}>*</span>
                </label>
                <select
                  name="company_id"
                  className="input"
                  value={companyId}
                  onChange={e => setCompanyId(e.target.value)}
                  required
                >
                  <option value="" disabled>اختر الشركة المرتبطة...</option>
                  {companies.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>
                  اسم الشركة (التصحيح) <span style={{ color: 'var(--bad)' }}>*</span>
                </label>
                <input
                  key={companyId}
                  name="company_name"
                  type="text"
                  className="input"
                  defaultValue={company?.name || editTx.companies?.name || ''}
                  placeholder="اسم الشركة الكلي..."
                  required
                />
              </div>
            </div>

            {/* 2. نوع الخدمة والمدير المسؤول */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="field">
                <label>
                  نوع الخدمة / المعاملة <span style={{ color: 'var(--bad)' }}>*</span>
                </label>
                <select
                  name="type"
                  className="input"
                  defaultValue={editTx.type || 'formation'}
                  required
                >
                  {TX_TYPES.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>
                  المدير المفوض
                </label>
                <input
                  key={companyId}
                  name="manager_name"
                  type="text"
                  className="input"
                  defaultValue={activeManagerName(company)}
                  placeholder="اسم المدير المفوض..."
                />
              </div>
            </div>

            {/* 3. حالة المعاملة + تاريخ المعاملة */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="field">
                <label>حالة سير العمل</label>
                <select
                  name="status"
                  className="input"
                  defaultValue={editTx.status || 'new'}
                >
                  {WORKFLOW_STATUS_LIST.map(s => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>تاريخ المعاملة</label>
                <input
                  name="tx_date"
                  type="date"
                  className="input num"
                  defaultValue={editTx.tx_date || baghdadDay()}
                />
              </div>
            </div>

            {/* 4. الأولوية والمحامي المكلف */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="field">
                <label>الأولوية</label>
                <select
                  name="priority"
                  className="input"
                  defaultValue={editTx.priority || 'medium'}
                >
                  <option value="high">عالية</option>
                  <option value="medium">متوسطة</option>
                  <option value="low">منخفضة</option>
                  <option value="urgent">عاجلة</option>
                </select>
              </div>

              <div className="field">
                <label>المحامي المكلف</label>
                <select
                  id="edit-lawyer-select"
                  name="lawyer_id"
                  className="input"
                  defaultValue={editTx.lawyer_id || ''}
                >
                  <option value="">غير معيّن</option>
                  {lawyerList.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 5. المبلغ والتعليقات */}
            <div className="field">
              <label>المبلغ / الأتعاب (د.ع)</label>
              <input
                name="fee"
                type="text"
                className="input num"
                defaultValue={editTx.fee ? formatNumberWithCommas(editTx.fee) : ''}
                onInput={e => {
                  const t = e.currentTarget
                  t.value = formatNumberWithCommas(t.value)
                }}
                placeholder="250,000"
              />
            </div>

            <div className="field">
              <label>الوصف والتعليقات</label>
              <textarea
                name="description"
                rows={2}
                className="input"
                defaultValue={editTx.description || ''}
                placeholder="تفاصيل عن حالة السجل والتصحيح..."
              />
            </div>
          </div>

          {/* Modal Footer */}
          <div className="modal-foot" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="submit"
                className="btn btn-primary"
              >
                حفظ وتصحيح المعاملة
              </button>
              <button
                type="button"
                onClick={() => setEditTx(null)}
                className="btn btn-ghost"
              >
                إلغاء
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const txIdToDelete = editTx.id
                setEditTx(null)
                handleDelete(txIdToDelete)
              }}
              className="btn btn-danger"
              style={{ fontSize: 'var(--fs-2)', padding: '8px 16px' }}
            >
              <span className="material-symbols-outlined text-base">delete</span>
              <span>حذف المعاملة</span>
            </button>
          </div>
        </form>
      </div>
    </div>
    </Portal>
  )
}
