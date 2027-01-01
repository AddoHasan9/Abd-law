'use client'

/** جدول المعاملات (الحاسبة) */
import { txType, priorityOf, formatDate } from '@/lib/constants'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { WorkflowStatus } from '@/components/ui/WorkflowStatus'
import type { TransactionFull, Company, CompanyWithWorkflow } from '@/types/database'

interface Props {
  filteredRows: TransactionFull[]
  companyMap: Map<string, CompanyWithWorkflow>
  getPersonInCharge: (co?: CompanyWithWorkflow | Company | null) => { name: string; roleLabel: string; }
  renderService: (t: TransactionFull, companyObj?: CompanyWithWorkflow | Company | null) => React.JSX.Element
  openTxMenu: (el: HTMLElement, t: TransactionFull) => void
  activeMenuTx: TransactionFull | null
}

export default function TransactionsTable({ filteredRows, companyMap, getPersonInCharge, renderService, openTxMenu, activeMenuTx }: Props) {
  return (
    <table className="stackable w-full border-collapse text-right text-xs table-auto">
      <thead>
        <tr className="border-b border-[var(--border-soft)] bg-[color:color-mix(in_srgb,var(--surface-2)_80%,transparent)] text-xs text-[var(--text-2)] font-medium">
          <th className="py-3 px-3 text-right">اسم الشركة</th>
          <th className="py-3 px-2 text-center">نوع الخدمة</th>
          <th className="py-3 px-2 text-center">المحامي المكلف</th>
          <th className="py-3 px-2 text-center">المسؤول</th>
          <th className="py-3 px-2 text-center">الأولوية</th>
          <th className="py-3 px-2 text-center">حالة سير العمل</th>
          <th className="py-3 px-2 text-center">تاريخ المعاملة</th>
          <th className="py-3 px-2 text-center w-[50px]">الإجراءات</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--border-soft)]">
        {filteredRows.map(t => {
          const pr = priorityOf(t.priority)
          const companyObj = t.company_id ? companyMap.get(t.company_id) || t.companies : t.companies
          const companyName = companyObj?.name || (t.companies as { name?: string })?.name || null
          const pic = getPersonInCharge(companyObj)
          const serviceLabel = t.type ? txType(t.type).label : null
          const isServiceValid = serviceLabel && serviceLabel !== '—'
          const lawyerName = t.profiles?.name || (t as unknown as { assigned_lawyer_name?: string }).assigned_lawyer_name || null
          const isIncompleteRecord = !companyName || !isServiceValid
          return (
            <tr
              key={t.id}
              className={`hover:bg-[color:color-mix(in_srgb,var(--accent)_4%,transparent)] transition-colors duration-200 ${
                isIncompleteRecord ? 'bg-accent/[0.04]' : ''
              }`}
            >
              {/* 1. Company Name */}
              <td className="py-4 px-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-surface-2 border border-line text-text-2 flex items-center justify-center shrink-0 shadow-card">
                    <span className="material-symbols-outlined text-xl">domain</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-sm text-[var(--text)] leading-snug">
                      {companyName || 'سجل غير مكتمل'}
                    </span>
                    {t.description && (
                      <span className="text-xs text-[var(--text-3)] font-medium mt-0.5 line-clamp-1 max-w-[320px]">
                        {t.description}
                      </span>
                    )}
                  </div>
                </div>
              </td>

              {/* 2. Service Type */}
              <td className="py-4 px-2 text-center align-middle">
                {renderService(t, companyObj)}
              </td>

              {/* 3. Assigned Lawyer */}
              <td className="py-4 px-2 text-center align-middle text-xs font-medium text-[var(--text)]">
                {lawyerName ? (
                  <span className="text-[var(--text)]">{lawyerName}</span>
                ) : (
                  <span className="text-xs font-medium text-[var(--text-3)] bg-[var(--surface-3)] px-3 py-0.5 rounded-full">
                    غير معيّن
                  </span>
                )}
              </td>

              {/* 4. Person In Charge */}
              <td className="py-4 px-2 text-center align-middle">
                <div className="flex flex-col items-center gap-1">
                  <span className="font-medium text-xs text-[var(--text)]">
                    {pic.name === 'سجل غير مكتمل' ? <span className="text-[var(--text-3)] italic">سجل غير مكتمل</span> : pic.name}
                  </span>
                  {pic.roleLabel && (
                    <span className="text-xs text-[var(--text-3)] whitespace-nowrap">
                      {pic.roleLabel}
                    </span>
                  )}
                </div>
              </td>

              {/* 5. Priority */}
              <td className="py-4 px-2 text-center align-middle">
                <span className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-medium ${
                  t.priority === 'high'
                    ? 'bg-bad/15 text-bad border border-bad/20'
                    : 'bg-surface-2 text-text-2 border border-line'
                }`}>
                  {pr.label}
                </span>
              </td>

              {/* 6. Reusable Workflow Status Badge Component */}
              <td className="py-4 px-2 text-center align-middle">
                <div className="flex justify-center">
                  <WorkflowStatus
                    status={t.status}
                    entityId={t.id}
                    entityType="transaction"
                    size="sm"
                  />
                </div>
              </td>

              {/* 7. Transaction Date */}
              <td className="py-4 px-2 text-center align-middle text-xs font-medium text-[var(--text-2)] num">
                {formatDate(t.tx_date)}
              </td>

              {/* 8. Actions Menu (⋮) on Every Row */}
              <td className="py-4 px-2 text-center align-middle">
                <div className="id-actions">
                {!t.id.startsWith('tx_') && <NudgeButton iconOnly record={['tasis', 'formation'].includes(t.type) && t.company_id ? { kind: 'formation', id: t.company_id } : { kind: 'tx', id: t.id }} />}
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); openTxMenu(e.currentTarget, t) }}
                  className={`w-8 h-8 rounded-full border transition inline-flex items-center justify-center text-sm font-medium shadow-card cursor-pointer ${
                    activeMenuTx?.id === t.id
                      ? 'bg-[var(--sel)] text-[var(--on-sel)]'
                      : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--surface-3)] hover:border-[var(--accent)]'
                  }`}
                  aria-label="خيارات المعاملة"
                >
                  ⋮
                </button>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
