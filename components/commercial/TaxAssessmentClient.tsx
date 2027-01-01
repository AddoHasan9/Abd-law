'use client'

import { baghdadDay } from '@/lib/date'
import { useOpenParam } from '@/lib/hooks/useOpenParam'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { useState, useEffect } from 'react'
import { useOpenOnNewParam } from '@/lib/hooks/useOpenOnNewParam'
import { AttachmentChip } from '@/components/ui/AttachmentField'
import { listAttachmentInfoAction } from '@/app/(app)/commercial/attachments/actions'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { PageHeader } from '@/components/ui/PageHeader'
import { KpiCard } from '@/components/ui/KpiCard'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import { DataPanel } from '@/components/ui/DataPanel'
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/Icon'
import { Empty } from '@/components/ui/Empty'
import { formatDate, formatMoney } from '@/lib/constants'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { deleteTaxAssessmentAction } from '@/app/(app)/commercial/tax-assessment/actions'
import { AnimatedTabs } from '@/components/ui/AnimatedTabs'
import type { TaxAssessment, Company } from '@/types/database'
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const AddTaxAssessmentModal = dynamic(() => import('./AddTaxAssessmentModal'), { ssr: false })

interface Props {
  assessments: TaxAssessment[]
  companies: Company[]
  lawyers?: Array<{ id: string; name: string }>
}

export default function TaxAssessmentClient({ assessments = [], companies = [], lawyers = [] }: Props) {
  const router = useRouter()
  const { can } = usePermissions()
  const canManage = can('companies', 'create')
  const canDelete = can('companies', 'delete')

  const [items, setItems] = useState<TaxAssessment[]>(assessments)
  const [searchTerm, setSearchTerm] = useState('')
  const [yearFilter, setYearFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'tax_cleared'>('all')

  const [isModalOpen, setIsModalOpen] = useState(false)
  // السجلات التي لها مرفق (معلومات خفيفة بدون الملف) — تتحدث عند إغلاق النافذة
  const [attachments, setAttachments] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    if (isModalOpen) return
    listAttachmentInfoAction('tax_assessment').then(rows => setAttachments(new Map(rows.map(r => [r.entity_id, r.file_name]))))
  }, [isModalOpen])
  const [editingItem, setEditingItem] = useState<TaxAssessment | null>(null)
  const [toastMsg, setToastMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    setItems(assessments)
  }, [assessments])

  const triggerToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToastMsg({ type, text })
    setTimeout(() => setToastMsg(null), 4000)
  }

  const currentYear = new Date().getFullYear()
  const availableYears = [currentYear - 1, currentYear - 2, currentYear - 3, currentYear - 4, currentYear - 5]

  // KPI Calculations
  const stats = {
    total: items.length,
    inProgress: items.filter(a => a.status === 'in_progress' || a.status === 'auditing' || a.status === 'assessed').length,
    cleared: items.filter(a => a.status === 'tax_cleared').length,
    totalTaxAmount: items.reduce((sum, a) => sum + (a.tax_amount_assessed || 0), 0),
  }

  const filteredItems = items.filter(item => {
    const coName = item.company_name || companies.find(c => c.id === item.company_id)?.name || ''
    const lawyer = item.assigned_lawyer_name || ''
    const branch = item.tax_branch || ''
    const fileNo = item.tax_file_number || ''
    const contracts = item.contracts_info || ''
    const imports = item.imports_info || ''

    const q = searchTerm.trim().toLowerCase()
    const matchesSearch =
      coName.toLowerCase().includes(q) ||
      lawyer.toLowerCase().includes(q) ||
      branch.toLowerCase().includes(q) ||
      fileNo.toLowerCase().includes(q) ||
      contracts.toLowerCase().includes(q) ||
      imports.toLowerCase().includes(q)

    if (!matchesSearch) return false

    if (yearFilter !== 'all' && item.year.toString() !== yearFilter) return false

    if (statusFilter === 'in_progress') {
      if (item.status === 'tax_cleared') return false
    } else if (statusFilter === 'tax_cleared') {
      if (item.status !== 'tax_cleared') return false
    }

    return true
  })

  const openAddModal = () => {
    setEditingItem(null)
    setIsModalOpen(true)
  }

  // فتح نافذة الإضافة من رابط ‎?new=1 (الإجراءات السريعة في لوحة التحكم)
  useOpenOnNewParam(() => openAddModal())

  const openEditModal = (item: TaxAssessment) => {
    setEditingItem(item)
    setIsModalOpen(true)
  }
  useOpenParam(assessments, openEditModal)

  const handleDelete = async (id: string, coName: string) => {
    if (!(await confirmAction({ title: 'حذف سجل التحاسب الضريبي', message: `سيُحذف سجل التحاسب الضريبي لشركة «${coName}».`, tone: 'danger' }))) return
    const before = items
    setItems(prev => prev.filter(i => i.id !== id))
    const res = await runAction(deleteTaxAssessmentAction(id), 'التحاسب الضريبي · الحذف')
    if (res?.success) {
      triggerToast('تم حذف ملف التحاسب الضريبي بنجاح')
      router.refresh()
    } else {
      setItems(before) // فشل الحذف: يعود الملف للجدول (نافذة الخطأ تظهر تلقائياً)
    }
  }

  const handleExportExcel = () => {
    if (!filteredItems.length) return
    const headers = ['اسم الشركة', 'سنة التحاسب', 'المحامي المكلف', 'الفرع الضريبي', 'رقم الإضبارة', 'العقود', 'الاستيرادات', 'الضريبة المقدرة', 'الحالة', 'براءة الذمة']
    const csvRows = [
      headers.join(','),
      ...filteredItems.map(a => [
        `"${(a.company_name || '').replace(/"/g, '""')}"`,
        `"${a.year}"`,
        `"${(a.assigned_lawyer_name || 'غير معين').replace(/"/g, '""')}"`,
        `"${(a.tax_branch || '').replace(/"/g, '""')}"`,
        `"${(a.tax_file_number || '').replace(/"/g, '""')}"`,
        `"${(a.contracts_info || '').replace(/"/g, '""')}"`,
        `"${(a.imports_info || '').replace(/"/g, '""')}"`,
        `"${a.tax_amount_assessed || 0}"`,
        `"${a.status === 'tax_cleared' ? 'براءة ذمة صادرة' : 'قيد الإجراء'}"`,
        `"${(a.clearance_letter_no || '').replace(/"/g, '""')}"`,
      ].join(','))
    ]
    const blob = new Blob(['\ufeff' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tax_assessments_${baghdadDay()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-6 w-full text-right" dir="rtl">
      
      {/* Toast Alert */}
      {toastMsg && (
        <div
          className={`fixed bottom-6 left-6 z-50 px-6 py-3 rounded-lg font-medium text-xs shadow-modal flex items-center gap-3 animate-scale-in text-on-fill ${
            toastMsg.type === 'ok' ? 'bg-ok-fill border border-ok/40/30' : 'bg-bad-fill border border-bad/40/30'
          }`}
        >
          <span className="material-symbols-outlined text-xl">
            {toastMsg.type === 'ok' ? 'check_circle' : 'error'}
          </span>
          <span>{toastMsg.text}</span>
        </div>
      )}

      <PageHeader
        icon="request_quote"
        tone="blue"
        title="التحاسب الضريبي"
        subtitle="متابعة التحاسب السنوي عن العقود والاستيرادات في الهيئة العامة للضرائب وإصدار براءات الذمة"
        actions={
          <>
{canManage && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openAddModal}
              className="btn btn-primary shadow-card flex items-center gap-2"
            >
              <Icon name="plus" />
              <span>إضافة تحاسب ضريبي</span>
            </button>
          </div>
        )}
          </>
        }
      />

      {/* المؤشرات — البطاقة الموحدة */}
      <div className="kpi-grid cols-4">
        <KpiCard featured label="ملفات التحاسب" value={stats.total} icon="folder_open" tone="blue" hint="كل الملفات" active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
        <KpiCard label="قيد المتابعة" value={stats.inProgress} icon="pending_actions" tone="amber" hint="لم تُحسم بعد" active={statusFilter === 'in_progress'} onClick={() => setStatusFilter('in_progress')} />
        <KpiCard label="براءة ذمة" value={stats.cleared} icon="task_alt" tone="emerald" hint="صدرت براءة الذمة" active={statusFilter === 'tax_cleared'} onClick={() => setStatusFilter('tax_cleared')} />
        <KpiCard label="الضرائب المقدّرة" value={stats.totalTaxAmount} icon="payments" tone="indigo" hint="إجمالي المبالغ" format="currency" onClick={() => setStatusFilter('all')} />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-4 rounded-lg bg-[var(--surface)] border border-[var(--border)] shadow-card flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        
        {/* Search Input */}
        <div className="relative flex-1 min-w-[280px]">
          <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-3)] pointer-events-none">
            search
          </span>
          <input aria-label="ابحث بالاسم، المحامي، الفرع الضريبي، رقم الإضبارة، العقود، أو الاستيرادات"
            type="text"
            style={{ paddingRight: '48px', paddingLeft: '16px' }}
            className="input search-input"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="ابحث بالاسم، المحامي، الفرع الضريبي، رقم الإضبارة، العقود، أو الاستيرادات..."
          />
        </div>

        {/* Year Filter Chips with Fluid Motion */}
        <AnimatedTabs
          layoutId="tax-assessment-years"
          size="sm"
          activeTab={yearFilter}
          onChange={setYearFilter}
          tabs={[
            { id: 'all', label: 'كل السنوات' },
            ...availableYears.map(yr => ({ id: yr.toString(), label: yr.toString() })),
          ]}
        />

        {/* Excel Export Button */}
        <button
          type="button"
          onClick={handleExportExcel}
          className="btn btn-ghost flex items-center gap-2 flex-none cursor-pointer"
          title="تصدير جدول التحاسب الضريبي إلى ملف بيانات إكسل"
        >
          <span className="material-symbols-outlined text-xl">download</span>
          <span>تصدير ملف إكسل</span>
        </button>
      </div>

      {/* Main Table Card */}
      <DataPanel icon="receipt_long" title="التحاسب الضريبي" subtitle="ملفات التحاسب الضريبي للشركات ومراحل إنجازها" count={filteredItems.length} total={items.length} unit="ملف">
        {filteredItems.length === 0 ? (
          <div className="p-12">
            <Empty
              icon="scale"
              title="لا توجد سجلات تحاسب ضريبي مطابقة"
              text="اضغط زر «إضافة تحاسب ضريبي» للبدء بمتابعة المعاملة الضريبية للشركات المدرجة بالنظام."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="stackable w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--text-3)] font-medium text-xs">
                  <th className="py-3 px-3 text-right">اسم الشركة</th>
                  <th className="py-3 px-2 text-center">سنة التحاسب</th>
                  <th className="py-3 px-2 text-center">العقود والاستيرادات</th>
                  <th className="py-3 px-2 text-center">المحامي المكلف</th>
                  <th className="py-3 px-2 text-center">بدء المهمة</th>
                  <th className="py-3 px-2 text-center">الفرع الضريبي والإضبارة</th>
                  <th className="py-3 px-2 text-center">الحالة</th>
                  <th className="py-3 px-2 text-center">براءة الذمة والوصل</th>
                  <th className="py-3 px-2 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(item => {
                  const targetCo = companies.find(c => c.id === item.company_id)
                  const coName = item.company_name || targetCo?.name || '—'
                  const isCleared = item.status === 'tax_cleared'

                  return (
                    <tr
                      key={item.id}
                      className="id-row border-b border-[var(--line-soft)] hover:bg-[color:color-mix(in_srgb,var(--surface-2)_60%,transparent)] transition-colors"
                      onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) openEditModal(item) }}
                      title="فتح ملف التحاسب"
                    >
                      {/* Company Name (Opens Tax Assessment Details directly) */}
                      <td className="py-4 px-3 font-medium">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-surface-2 border border-line text-text-2 flex items-center justify-center flex-none">
                            <span className="material-symbols-outlined text-xl">receipt_long</span>
                          </div>
                          {item.company_id ? (
                            <Link href={`/commercial/companies/${item.company_id}`} className="id-co-link font-medium text-ui text-[var(--text)]" title="فتح الملف الشامل للشركة">{coName}</Link>
                          ) : (
                            <span className="font-medium text-ui text-[var(--text)]">{coName}</span>
                          )}
                        </div>
                      </td>

                      {/* Assessment Year */}
                      <td className="py-4 px-2 text-center font-bold num">
                        <span className="px-3 py-1 rounded-md bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)] border border-[color:color-mix(in_srgb,var(--accent)_20%,transparent)]">
                          {item.year}
                        </span>
                      </td>

                      {/* Contracts & Imports Details */}
                      <td className="py-4 px-2 text-center">
                        <div className="flex flex-col gap-1 items-center">
                          {item.contracts_info && (
                            <span className="text-xs text-[var(--warn)]" title={item.contracts_info}>
                              عقود: {item.contracts_amount ? `${formatMoney(item.contracts_amount)}` : 'مثبتة'}
                            </span>
                          )}
                          {item.imports_info && (
                            <span className="text-xs text-text" title={item.imports_info}>
                              استيرادات: {item.imports_amount ? `${formatMoney(item.imports_amount)}` : 'مثبتة'}
                            </span>
                          )}
                          {!item.contracts_info && !item.imports_info && (
                            <span className="text-[var(--text-3)]">—</span>
                          )}
                        </div>
                      </td>

                      {/* Lawyer */}
                      <td className="py-4 px-2 text-center font-medium text-[var(--text-2)]">
                        {item.assigned_lawyer_name || 'غير معين'}
                      </td>

                      {/* Start Date */}
                      <td className="py-4 px-2 text-center text-[var(--text-3)] num">
                        {item.tx_start_date ? formatDate(item.tx_start_date) : '—'}
                      </td>

                      {/* Tax Branch & File Number */}
                      <td className="py-4 px-2 text-center">
                        <div className="flex flex-col gap-0.5 items-center">
                          <span className="font-medium text-[var(--text-2)]">{item.tax_branch || 'الفرع المختص'}</span>
                          {item.tax_file_number && (
                            <span className="text-xs text-[var(--text-3)] num">إضبارة: {item.tax_file_number}</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-2 text-center">
                        {isCleared ? (
                          <span className="badge-completed">
                            ✓ براءة ذمة
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-accent/15 text-[var(--warn)] whitespace-nowrap border border-accent/30 ">
                            <span className="w-3.5 h-3.5 border-2 border-accent/30 border-t-amber-400 rounded-full animate-spin flex-none" />
                            <span>
                              {item.status === 'auditing' ? 'قيد التدقيق' : item.status === 'assessed' ? 'تم التخمين' : 'قيد المراجعة'}
                            </span>
                          </span>
                        )}
                      </td>

                      {/* Clearance & Receipt Info */}
                      <td className="py-4 px-2 text-center">
                        {attachments.has(item.id) && <AttachmentChip entity="tax_assessment" entityId={item.id} name={attachments.get(item.id)} />}
                        {isCleared ? (
                          <div className="flex flex-col gap-0.5 items-center text-xs">
                            {item.clearance_letter_no && <span>كتاب: <strong className="num text-[var(--ok)]">{item.clearance_letter_no}</strong></span>}
                            {item.clearance_date && <span className="text-[var(--text-3)] num">{formatDate(item.clearance_date)}</span>}
                          </div>
                        ) : item.tax_amount_assessed ? (
                          <span className="text-[var(--warn)] font-medium num">{formatMoney(item.tax_amount_assessed)}</span>
                        ) : (
                          <span className="text-[var(--text-3)]">—</span>
                        )}
                      </td>

                      {/* الإجراءات: فتح الملف + حذف */}
                      <td className="py-4 px-2 text-left whitespace-nowrap">
                        <div className="id-actions">
                          <button type="button" onClick={() => openEditModal(item)} className="id-icon-btn" title="فتح ملف التحاسب" aria-label="فتح ملف التحاسب">
                            <span className="material-symbols-outlined" aria-hidden>edit</span>
                          </button>
                          <NudgeButton iconOnly record={{ kind: 'tax', id: item.id }} />
                          {canDelete && (
                            <button type="button" onClick={() => handleDelete(item.id, coName)} className="id-icon-btn is-danger" title="حذف ملف التحاسب" aria-label="حذف ملف التحاسب">
                              <span className="material-symbols-outlined" aria-hidden>delete</span>
                            </button>
                          )}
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

      {/* Modal for Add / Edit */}
      {isModalOpen && (
        <AddTaxAssessmentModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          companies={companies}
          lawyers={lawyers}
          editingAssessment={editingItem}
          onSuccess={() => {
            triggerToast(editingItem ? 'تم تحديث ملف التحاسب بنجاح' : 'تمت إضافة ملف التحاسب الضريبي بنجاح')
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
