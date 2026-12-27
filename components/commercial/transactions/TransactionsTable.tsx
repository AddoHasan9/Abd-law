'use client'

/** جدول المعاملات (الحاسبة) */
import { txType, priorityOf, formatDate } from '@/lib/constants'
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
        <tr className="border-b border-[var(--border-soft)] bg-[color:color-mix(in_srgb,var(--surface-2)_80%,transparent)] text-xs text-[var(--text-2)] font-bold">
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
              className={`hover:bg-[color:color-mix(in_srgb,var(--accent)_4%,transparent)] dark:hover:bg-[color:color-mix(in_srgb,var(--accent)_8%,transparent)] transition-colors duration-200 ${
                isIncompleteRecord ? 'bg-amber-500/[0.04]' : ''
              }`}
            >
              {/* 1. Company Name */}
              <td className="py-3.5 px-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[var(--accent-soft)] to-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] border border-[color:color-mix(in_srgb,var(--accent)_20%,transparent)] text-[var(--accent)] flex items-center justify-center shrink-0 shadow-xs">
                    <span className="material-symbols-outlined text-[19px]">domain</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-[13.5px] text-[var(--text)] leading-snug">
                      {companyName || 'سجل غير مكتمل'}
                    </span>
                    {t.description && (
                      <span className="text-[11.5px] text-[var(--text-3)] font-medium mt-0.5 truncate max-w-[320px]">
                        {t.description}
                      </span>
                    )}
                  </div>
                </div>
              </td>

              {/* 2. Service Type */}
              <td className="py-3.5 px-3 text-center align-middle">
                {renderService(t, companyObj)}
              </td>

              {/* 3. Assigned Lawyer */}
              <td className="py-3.5 px-3 text-center align-middle text-xs font-bold text-[var(--text)]">
                {lawyerName ? (
                  <span className="text-[var(--text)]">{lawyerName}</span>
                ) : (
                  <span className="text-[11px] font-semibold text-[var(--text-3)] bg-[var(--surface-3)] px-2.5 py-0.5 rounded-full">
                    غير معيّن
                  </span>
                )}
              </td>

              {/* 4. Person In Charge */}
              <td className="py-3.5 px-3 text-center align-middle">
                <div className="flex flex-col items-center gap-1">
                  <span className="font-bold text-xs text-[var(--text)]">
                    {pic.name === 'سجل غير مكتمل' ? <span className="text-[var(--text-3)] italic">سجل غير مكتمل</span> : pic.name}
                  </span>
                  {pic.roleLabel && (
                    <span className="text-[10px] font-bold text-[var(--accent)] dark:text-cyan-400 bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] border border-[color:color-mix(in_srgb,var(--accent)_15%,transparent)] px-2 py-0.5 rounded-full">
                      {pic.roleLabel}
                    </span>
                  )}
                </div>
              </td>

              {/* 5. Priority */}
              <td className="py-3.5 px-3 text-center align-middle">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  t.priority === 'high'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                    : t.priority === 'medium'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                    : 'bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] border border-[color:color-mix(in_srgb,var(--accent)_20%,transparent)]'
                }`}>
                  {pr.label}
                </span>
              </td>

              {/* 6. Reusable Workflow Status Badge Component */}
              <td className="py-3.5 px-3 text-center align-middle">
                <div className="flex justify-center">
                  <WorkflowStatus
                    status={t.status}
                    entityId={t.id}
                    entityType="transaction"
                    companyId={t.company_id}
                    size="sm"
                  />
                </div>
              </td>

              {/* 7. Transaction Date */}
              <td className="py-3.5 px-3 text-center align-middle text-xs font-bold text-[var(--text-2)] num">
                {formatDate(t.tx_date)}
              </td>

              {/* 8. Actions Menu (⋮) on Every Row */}
              <td className="py-3.5 px-4 text-center align-middle">
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); openTxMenu(e.currentTarget, t) }}
                  className={`w-8 h-8 rounded-full border transition inline-flex items-center justify-center text-sm font-bold shadow-xs cursor-pointer ${
                    activeMenuTx?.id === t.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] ring-1 ring-inset ring-[color:color-mix(in_srgb,var(--accent)_22%,transparent)]'
                      : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--accent)] hover:text-white dark:text-slate-950 hover:border-[var(--accent)]'
                  }`}
                  aria-label="خيارات المعاملة"
                >
                  ⋮
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
