'use client'

/** بطاقات المعاملات (الهاتف) */
import type { Dispatch, SetStateAction } from 'react'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { priorityOf, formatDate } from '@/lib/constants'
import { WorkflowStatus } from '@/components/ui/WorkflowStatus'
import type { TransactionFull, Company, CompanyWithWorkflow } from '@/types/database'

interface Props {
  filteredRows: TransactionFull[]
  companyMap: Map<string, CompanyWithWorkflow>
  getPersonInCharge: (co?: CompanyWithWorkflow | Company | null) => { name: string; roleLabel: string; }
  activeMenuTx: TransactionFull | null
  openTxMenu: (el: HTMLElement, t: TransactionFull) => void
  renderService: (t: TransactionFull, companyObj?: CompanyWithWorkflow | Company | null) => React.JSX.Element
  setAssignLawyerTx: Dispatch<SetStateAction<TransactionFull | null>>
}

export default function TransactionCards({ filteredRows, companyMap, getPersonInCharge, activeMenuTx, openTxMenu, renderService, setAssignLawyerTx }: Props) {
  return (
    <div className="txm-list">
      {filteredRows.map(t => {
        const pr = priorityOf(t.priority)
        const companyObj = t.company_id ? companyMap.get(t.company_id) || t.companies : t.companies
        const companyName = companyObj?.name || (t.companies as { name?: string })?.name || null
        const pic = getPersonInCharge(companyObj)
        const lawyerName = t.profiles?.name || (t as unknown as { assigned_lawyer_name?: string }).assigned_lawyer_name || null
        const isMenuOpen = activeMenuTx?.id === t.id
        return (
          <article key={t.id} className={`txm-card${isMenuOpen ? ' is-open' : ''}${!companyName ? ' is-incomplete' : ''}`}>
            <header className="txm-head">
              <span className="txm-ico material-symbols-outlined" aria-hidden>domain</span>
              <div className="txm-title">
                <b>{companyName || 'سجل غير مكتمل'}</b>
                {t.description && <small>{t.description}</small>}
              </div>
              {!t.id.startsWith('tx_') && <NudgeButton iconOnly record={['tasis', 'formation'].includes(t.type) && t.company_id ? { kind: 'formation', id: t.company_id } : { kind: 'tx', id: t.id }} />}
              <button type="button" className={`txm-more${isMenuOpen ? ' is-on' : ''}`} aria-label="خيارات المعاملة"
                onClick={e => { e.stopPropagation(); openTxMenu(e.currentTarget, t) }}>
                <span className="material-symbols-outlined" aria-hidden>more_vert</span>
              </button>
            </header>
            <div className="txm-tags">
              {renderService(t, companyObj)}
              <span className={`txm-prio is-${t.priority || 'low'}`}><i aria-hidden />{pr.label}</span>
            </div>
            <dl className="txm-grid">
              <div>
                <dt>المسؤول</dt>
                <dd>{pic.name === 'سجل غير مكتمل' ? <span className="txm-muted">—</span> : pic.name}{pic.roleLabel && <em>{pic.roleLabel}</em>}</dd>
              </div>
              <div>
                <dt>المحامي المكلف</dt>
                <dd>{lawyerName ?? (
                  <button type="button" className="txm-assign" onClick={() => setAssignLawyerTx(t)}>
                    <span className="material-symbols-outlined" aria-hidden>person_add</span>تعيين
                  </button>
                )}</dd>
              </div>
              <div>
                <dt>الحالة</dt>
                <dd><WorkflowStatus status={t.status} entityId={t.id} entityType="transaction" size="sm" /></dd>
              </div>
              <div>
                <dt>التاريخ</dt>
                <dd className="num">{formatDate(t.tx_date)}</dd>
              </div>
            </dl>
          </article>
        )
      })}
    </div>
  )
}
