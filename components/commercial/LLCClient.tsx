'use client'

import { useState, useMemo } from 'react'
import { useOpenParam } from '@/lib/hooks/useOpenParam'
import { NudgeButton } from '@/components/notices/NudgeHost'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { PageHeader } from '@/components/ui/PageHeader'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import { DataPanel } from '@/components/ui/DataPanel'
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/Icon'
import { Empty } from '@/components/ui/Empty'
import { WorkflowStatus } from '@/components/ui/WorkflowStatus'
import type { TransactionFull, Company, CompanyWithWorkflow } from '@/types/database'
import AddLLCTransactionModal from './AddLLCTransactionModal'
import { formatDate, formatMoney } from '@/lib/constants'
import { deleteTransactionAction } from '@/app/(app)/commercial/actions'
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const LLCTransactionDetailsModal = dynamic(() => import('./LLCTransactionDetailsModal'), { ssr: false })

interface Props {
  transactions: TransactionFull[]
  companies: Company[]
  lawyers?: Array<{ id: string; name: string }>
}

const LLC_TYPE_KEYS = new Set([
  'capital-up',
  'share-sale',
  'certify',
  'mgr-renew',
  'activity',
  'relocation',
  'final-acc',
])

const LLC_TYPE_BADGES: Record<string, { label: string }> = {
  'capital-up': { label: 'زيادة رأس المال' },
  'share-sale': { label: 'بيع أسهم' },
  'certify': { label: 'تصديق الأوراق' },
  'mgr-renew': { label: 'استمرار تعيين' },
  'activity': { label: 'إضافة وحذف نشاط' },
  'relocation': { label: 'نقل مقر' },
  'final-acc': { label: 'حسابات ختامية' },
}

export default function LLCClient({ transactions = [], companies = [], lawyers = [] }: Props) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const companyMap = useMemo(() => new Map((companies as CompanyWithWorkflow[]).map(c => [c.id, c])), [companies])
  const [selectedInitialType, setSelectedInitialType] = useState('capital-up')

  // Edit / Details Modal State
  const [selectedTxForEdit, setSelectedTxForEdit] = useState<TransactionFull | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)

  // Filter transactions belonging to LLC
  const llcTransactions = transactions.filter(t => LLC_TYPE_KEYS.has(t.type))

  const filteredTransactions = llcTransactions.filter(t => {
    const coName = t.companies?.name || ''
    const desc = t.description || ''
    const lacks = t.lacks || ''
    const match =
      coName.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      desc.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      lacks.toLowerCase().includes(searchTerm.trim().toLowerCase())

    return match
  })

  const handleDelete = async (txId: string) => {
    if (!(await confirmAction({ title: 'حذف المعاملة', message: 'هل أنت متأكد من حذف هذه المعاملة؟', tone: 'danger' }))) return
    await runAction(deleteTransactionAction(txId), 'قسم المحدودة · الحذف')
    router.refresh()
  }

  const openAddModal = (typeKey?: string) => {
    setSelectedInitialType(typeKey || 'capital-up')
    setIsAddModalOpen(true)
  }

  const openEditModal = (tx: TransactionFull) => {
    setSelectedTxForEdit(tx)
    setIsEditModalOpen(true)
  }
  useOpenParam(llcTransactions, openEditModal)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      <PageHeader
        icon="history_edu"
        tone="indigo"
        title="قسم المحدودة"
        subtitle="إدارة ومتابعة كافة معاملات المحدودة: زيادة رأس المال، بيع الأسهم، تصديق الأوراق، استمرار التعيين، النشاط، نقل المقر، والحسابات الختامية"
        actions={
          <>
<div style={{ display: 'flex', gap: '12px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openAddModal()}
            style={{ padding: '8px 16px', fontSize: 'var(--fs-3)', fontWeight: 500 }}
          >
            <Icon name="plus" />
            <span>معاملة جديدة</span>
          </button>
        </div>
          </>
        }
      />

      {/* Search Bar */}
      <div className="card" style={{ padding: '12px 16px' }}>
        <div style={{ position: 'relative', width: '100%', maxWidth: '460px' }}>
          <span style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none', display: 'flex', alignItems: 'center' }}>
            <Icon name="search" />
          </span>
          <input aria-label="ابحث باسم الشركة، الوصف، أو النواقص"
            type="text"
            className="input search-input"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم الشركة، الوصف، أو النواقص..."
            style={{ paddingRight: '48px', paddingLeft: '16px', fontSize: 'var(--fs-2)' }}
          />
        </div>
      </div>

      {/* Table of Transactions */}
      <DataPanel icon="corporate_fare" title="معاملات الشركات المحدودة" subtitle="المعاملات الجارية والمنجزة للشركات المحدودة المسجلة" count={filteredTransactions.length} total={llcTransactions.length} unit="معاملة">
        {filteredTransactions.length === 0 ? (
          <div className="p-8">
            <Empty
              icon="badge"
              title="لا توجد معاملات مسجلة في هذا التصنيف"
              text="اضغط زر «معاملة جديدة» لإدراج معاملة جديدة في قسم المحدودة واختيار شركة مسجلة أو إدخال يدوي."
            />
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="stackable w-full border-collapse text-right text-xs table-auto">
              <thead>
                <tr className="border-b border-[var(--border-soft)] bg-[color:color-mix(in_srgb,var(--surface-2)_80%,transparent)] text-xs text-[var(--text-2)] font-medium">
                  <th className="py-3 px-3 text-right">الشركة</th>
                  <th className="py-3 px-2 text-center">نوع المعاملة</th>
                  <th className="py-3 px-2 text-center">المدير المفوض</th>
                  <th className="py-3 px-2 text-center">تاريخ البدء</th>
                  <th className="py-3 px-2 text-right">تفاصيل / النواقص</th>
                  <th className="py-3 px-2 text-center">الحالة</th>
                  <th className="py-3 px-2 text-center">الأتعاب</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {filteredTransactions.map(tx => {
                  const typeMeta = LLC_TYPE_BADGES[tx.type] || { label: tx.type }

                  // Custom detail subtitle for capital-up or share-sale
                  let customDetail = ''
                  if (tx.type === 'capital-up' && (tx.capital_before || tx.capital_after)) {
                    customDetail = `من: ${tx.capital_before ? formatMoney(tx.capital_before) : '—'} ← إلى: ${tx.capital_after ? formatMoney(tx.capital_after) : '—'}`
                  } else if (tx.type === 'share-sale' && (tx.seller_name || tx.buyer_name)) {
                    customDetail = `البائع: ${tx.seller_name || '—'} ➔ المشتري: ${tx.buyer_name || '—'}`
                  }

                  const compObj = tx.company_id ? companyMap.get(tx.company_id) : (tx.companies as CompanyWithWorkflow | null)
                  const activeMgr = compObj?.managers?.find(m => m.active)?.name || compObj?.managers?.[0]?.name || '—'

                  return (
                    <tr
                      key={tx.id}
                      className="id-row hover:bg-[color:color-mix(in_srgb,var(--accent)_4%,transparent)] transition-colors duration-200"
                      onClick={e => { if (!(e.target as HTMLElement).closest('a,button,[role="menu"],[role="listbox"]')) openEditModal(tx) }}
                      title="فتح المعاملة"
                    >
                      {/* Company Name (Clickable to open Details Modal) */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-md bg-surface-2 border border-line text-text-2 flex items-center justify-center shrink-0 shadow-card group-hover:scale-105 transition-transform">
                            <span className="material-symbols-outlined text-xl">domain</span>
                          </div>
                          {tx.company_id ? (
                            <Link href={`/commercial/companies/${tx.company_id}`} className="id-co-link font-medium text-sm text-[var(--text)] leading-snug" title="فتح الملف الشامل للشركة">
                              {tx.companies?.name || 'شركة محدودة'}
                            </Link>
                          ) : (
                            <span className="font-medium text-sm text-[var(--text)] leading-snug">{tx.companies?.name || 'شركة محدودة'}</span>
                          )}
                        </div>
                      </td>

                      {/* Tx Type */}
                      <td className="py-4 px-3 text-center align-middle">
                        <span className="svc-pill">{typeMeta.label}</span>
                      </td>

                      {/* Manager Name */}
                      <td className="py-4 px-3 text-center align-middle text-xs font-medium text-[var(--text-2)]">
                        {activeMgr}
                      </td>

                      {/* Start Date */}
                      <td className="py-4 px-3 text-center align-middle text-xs font-medium text-[var(--text-2)] num">
                        {tx.tx_date ? formatDate(tx.tx_date) : '—'}
                      </td>

                      {/* Details & Lacks */}
                      <td className="py-4 px-3 text-right align-middle max-w-[260px]">
                        <div className="flex flex-col gap-1">
                          {customDetail && (
                            <span className="text-xs font-medium text-[var(--text)]">
                              {customDetail}
                            </span>
                          )}
                          {tx.lacks ? (
                            <div className="flex items-center gap-2 text-[var(--bad)] text-xs font-medium">
                              <span className="material-symbols-outlined text-base shrink-0">warning</span>
                              <span className="line-clamp-1" title={tx.lacks}>{tx.lacks}</span>
                            </div>
                          ) : !customDetail ? (
                            <span className="text-[var(--text-3)] text-xs">لا توجد نواقص</span>
                          ) : null}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-3 text-center align-middle">
                        <WorkflowStatus
                          status={tx.status}
                          entityId={tx.id}
                          entityType="transaction"
                          size="sm"
                        />
                      </td>

                      {/* Fee */}
                      <td className="py-4 px-3 text-center align-middle font-medium text-xs num text-[var(--text)]">
                        {tx.fee ? formatMoney(tx.fee) : '—'}
                      </td>

                      {/* الإجراءات: فتح المعاملة + حذف */}
                      <td className="py-4 px-3 text-left align-middle whitespace-nowrap">
                        <div className="id-actions">
                          <button type="button" onClick={() => openEditModal(tx)} className="id-icon-btn" title="فتح المعاملة" aria-label="فتح المعاملة">
                            <span className="material-symbols-outlined" aria-hidden>edit</span>
                          </button>
                          <NudgeButton iconOnly record={{ kind: 'llc', id: tx.id }} />
                          <button type="button" onClick={() => handleDelete(tx.id)} className="id-icon-btn is-danger" title="حذف المعاملة" aria-label="حذف المعاملة">
                            <span className="material-symbols-outlined" aria-hidden>delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </DataPanel>

      {/* Add Modal */}
      {isAddModalOpen && (
        <AddLLCTransactionModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          companies={companies}
          initialType={selectedInitialType}
          lawyers={lawyers}
          onSuccess={() => {
            router.refresh()
          }}
        />
      )}

      {/* Edit / Details Modal */}
      {isEditModalOpen && selectedTxForEdit && (
        <LLCTransactionDetailsModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false)
            setSelectedTxForEdit(null)
          }}
          transaction={selectedTxForEdit}
          companies={companies}
          lawyers={lawyers}
          onUpdated={() => {
            router.refresh()
          }}
          onDeleted={() => {
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
