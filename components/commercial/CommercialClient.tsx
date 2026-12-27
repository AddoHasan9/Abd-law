'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { PageHeader } from '@/components/ui/PageHeader'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { DataPanel } from '@/components/ui/DataPanel'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { TX_TYPES, PRIORITIES, txType, priorityOf, formatDate } from '@/lib/constants'
import { WORKFLOW_STATUS_LIST } from '@/lib/workflow-status'
import { Empty } from '@/components/ui/Empty'
import { Portal } from '@/components/ui/Portal'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import dynamic from 'next/dynamic'
import TxBoard from './TxBoard'
import type { TransactionFull, Company, CompanyWithWorkflow } from '@/types/database'
import {
assignLawyerToTransactionAction, deleteTransactionAction,
archiveTransactionAction
} from '@/app/(app)/commercial/actions'
import TransactionEditModal from './transactions/TransactionEditModal'
import AssignLawyerModal from './transactions/AssignLawyerModal'
import TransactionsTable from './transactions/TransactionsTable'
import TransactionCards from './transactions/TransactionCards'

const AddTransactionModal = dynamic(() => import('./AddTransactionModal'), { ssr: false })

interface Props {
  heading?: string
  rows?: TransactionFull[]
  companies?: Company[]
}

const SERVICE_TYPE_STYLES: Record<string, { label: string; bg: string; color: string; border: string }> = {
  'formation': { label: 'تأسيس شركة', bg: 'rgba(2, 132, 199, 0.08)', color: '#0284c7', border: '1px solid rgba(2, 132, 199, 0.25)' },
  'tasis': { label: 'تأسيس شركة', bg: 'rgba(2, 132, 199, 0.08)', color: '#0284c7', border: '1px solid rgba(2, 132, 199, 0.25)' },
  'share-sale': { label: 'بيع أسهم', bg: 'rgba(249, 115, 22, 0.08)', color: '#ea580c', border: '1px solid rgba(249, 115, 22, 0.25)' },
  'capital-up': { label: 'زيادة رأس المال', bg: 'rgba(99, 102, 241, 0.08)', color: '#4f46e5', border: '1px solid rgba(99, 102, 241, 0.25)' },
  'certify': { label: 'تصديق أوراق', bg: 'rgba(16, 185, 129, 0.08)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.25)' },
  'mgr-renew': { label: 'استمرار تعيين', bg: 'rgba(168, 85, 247, 0.08)', color: '#9333ea', border: '1px solid rgba(168, 85, 247, 0.25)' },
  'activity': { label: 'إضافة/حذف نشاط', bg: 'rgba(6, 182, 212, 0.08)', color: '#0891b2', border: '1px solid rgba(6, 182, 212, 0.25)' },
  'relocation': { label: 'نقل مقر', bg: 'rgba(245, 158, 11, 0.08)', color: '#d97706', border: '1px solid rgba(245, 158, 11, 0.25)' },
  'final-acc': { label: 'حسابات ختامية', bg: 'rgba(20, 184, 166, 0.08)', color: '#0d9488', border: '1px solid rgba(20, 184, 166, 0.25)' },
  'tax-assess': { label: 'تحاسب ضريبي', bg: 'rgba(16, 185, 129, 0.08)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.25)' },
  'tax-clear': { label: 'براءة ذمة ضريبية', bg: 'rgba(16, 185, 129, 0.08)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.25)' },
  'tax-id-new': { label: 'إصدار هوية ضريبية', bg: 'rgba(16, 185, 129, 0.08)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.25)' },
  'tax-id-renew': { label: 'تجديد هوية ضريبية', bg: 'rgba(16, 185, 129, 0.08)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.25)' },
  'chamber-new': { label: 'إصدار هوية غرفة', bg: 'rgba(249, 115, 22, 0.08)', color: '#ea580c', border: '1px solid rgba(249, 115, 22, 0.25)' },
  'plan-id': { label: 'إصدار هوية تخطيط', bg: 'rgba(245, 158, 11, 0.08)', color: '#d97706', border: '1px solid rgba(245, 158, 11, 0.25)' },
  'plan-id-renew': { label: 'تجديد هوية تخطيط', bg: 'rgba(245, 158, 11, 0.08)', color: '#d97706', border: '1px solid rgba(245, 158, 11, 0.25)' },
  'importer-id-new': { label: 'إصدار هوية مستورد', bg: 'rgba(6, 182, 212, 0.08)', color: '#0891b2', border: '1px solid rgba(6, 182, 212, 0.25)' },
  'importer-id-renew': { label: 'تجديد هوية مستورد', bg: 'rgba(6, 182, 212, 0.08)', color: '#0891b2', border: '1px solid rgba(6, 182, 212, 0.25)' },
  'importer_id': { label: 'هوية مستورد', bg: 'rgba(6, 182, 212, 0.08)', color: '#0891b2', border: '1px solid rgba(6, 182, 212, 0.25)' },
  'tax_id': { label: 'هوية ضريبية', bg: 'rgba(16, 185, 129, 0.08)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.25)' },
  'chamber_id': { label: 'هوية الغرفة التجارية', bg: 'rgba(249, 115, 22, 0.08)', color: '#ea580c', border: '1px solid rgba(249, 115, 22, 0.25)' },
  'planning_id': { label: 'هوية التخطيط', bg: 'rgba(245, 158, 11, 0.08)', color: '#d97706', border: '1px solid rgba(245, 158, 11, 0.25)' },
}

function getPersonInCharge(co?: CompanyWithWorkflow | Company | null): { name: string; roleLabel: string } {
  if (!co) return { name: 'سجل غير مكتمل', roleLabel: '' }
  const c = co as CompanyWithWorkflow
  const isEstablished = c.status === 'established' || c.status === 'done'
  const managers = c.managers ?? []
  const activeManager = managers.find(m => m.active)?.name || c.manager || null
  const shareholders = c.shareholders ?? []
  const primaryShareholder = shareholders[0]?.name || null

  if (isEstablished && activeManager) {
    return { name: activeManager, roleLabel: 'المدير المفوض' }
  } else if (primaryShareholder) {
    return { name: primaryShareholder, roleLabel: 'المساهم الرئيسي' }
  } else if (activeManager) {
    return { name: activeManager, roleLabel: 'المدير المفوض' }
  } else {
    return { name: 'سجل غير مكتمل', roleLabel: '' }
  }
}

export default function CommercialClient({ heading = 'المعاملات التجارية', rows = [], companies = [] }: Props) {
  const router = useRouter()
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [localRows, setLocalRows] = useState<TransactionFull[]>(rows)
  const [activeMenuTx, setActiveMenuTx] = useState<TransactionFull | null>(null)
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // Modals state
  const [assignLawyerTx, setAssignLawyerTx] = useState<TransactionFull | null>(null)
  const [editTx, setEditTx] = useState<TransactionFull | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [onlyIncompleteFilter, setOnlyIncompleteFilter] = useState(false)

  useModalBodyLock(Boolean(editTx), () => setEditTx(null))

  useEffect(() => {
    setLocalRows(rows)
  }, [rows])

  useEffect(() => {
    function handleScrollOrResize() {
      if (activeMenuTx) {
        setActiveMenuTx(null)
        setMenuCoords(null)
      }
    }
    if (activeMenuTx) {
      window.addEventListener('scroll', handleScrollOrResize, true)
      window.addEventListener('resize', handleScrollOrResize)
    }
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [activeMenuTx])

  const triggerToast = (msg: string) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 4000)
  }

  // Map companies by id for quick lookup
  const companyMap = useMemo(() => {
    const map = new Map<string, CompanyWithWorkflow>()
    companies.forEach(c => map.set(c.id, c as CompanyWithWorkflow))
    return map
  }, [companies])

  // Extract lawyer/staff options
  const lawyerList = useMemo(() => {
    const map = new Map<string, string>()
    map.set('db13125d-3aa1-46ab-9159-8fad18746623', 'منتظر الخزرجي')
    localRows.forEach(r => {
      if (r.profiles?.id && r.profiles?.name && !r.profiles.id.startsWith('prof_')) {
        map.set(r.profiles.id, r.profiles.name)
      }
    })
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [localRows])

  // Detect incomplete / orphaned records
  const incompleteCount = useMemo(() => {
    return localRows.filter(t => {
      const co = t.company_id ? companyMap.get(t.company_id) || t.companies : t.companies
      return !co?.name || !t.type || t.type === '—'
    }).length
  }, [localRows, companyMap])

  // Auto-close action menu on scroll or resize to prevent floating or jumping
  useEffect(() => {
    if (!activeMenuTx) return
    const handleScrollOrResize = () => {
      setActiveMenuTx(null)
      setMenuCoords(null)
    }
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [activeMenuTx])

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [lawyerFilter, setLawyerFilter] = useState('')
  // طريقة العرض: جدول أو لوحة Kanban (تُحفظ على هذا الجهاز)
  const [view, setView] = useState<'table' | 'board'>('table')
  useEffect(() => {
    try { if (localStorage.getItem('commercial-view') === 'board') setView('board') } catch { /* وضع خاص */ }
  }, [])
  const switchView = (v: 'table' | 'board') => {
    setView(v)
    try { localStorage.setItem('commercial-view', v) } catch { /* وضع خاص */ }
  }

  /** فتح قائمة الإجراءات (⋮) قرب الزر، داخل حدود الشاشة */
  const openTxMenu = (el: HTMLElement, t: TransactionFull) => {
    if (activeMenuTx?.id === t.id) {
      setActiveMenuTx(null)
      setMenuCoords(null)
      return
    }
    const rect = el.getBoundingClientRect()
    const menuHeight = 240
    const menuWidth = 210
    let top = rect.bottom + 6
    if (top + menuHeight > window.innerHeight - 12) top = Math.max(12, rect.top - menuHeight - 6)
    let left = rect.left
    if (left + menuWidth > window.innerWidth - 12) left = window.innerWidth - menuWidth - 12
    if (left < 12) left = 12
    setMenuCoords({ top, left })
    setActiveMenuTx(t)
  }

  /** شارة نوع الخدمة — التأسيس يعرض مرحلة الوديعة كسطر صغير أنيق تحت الشارة بدل شارة طويلة */
  const renderService = (t: TransactionFull, companyObj?: CompanyWithWorkflow | Company | null) => {
    const serviceLabel = t.type ? txType(t.type).label : null
    const isServiceValid = serviceLabel && serviceLabel !== '—'
    const stStyle = SERVICE_TYPE_STYLES[t.type]
    const isFormation = t.type === 'formation' || t.type === 'tasis'
    const isDepositReleased = companyObj?.deposit_released || Boolean(companyObj?.deposit_released_at)
    const isInDepositPhase = isFormation && !isDepositReleased && Boolean(companyObj?.cert_date || companyObj?.status === 'established')

    if (isFormation && (isDepositReleased || isInDepositPhase)) {
      const base = stStyle ?? { label: 'تأسيس شركة', bg: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--line)' }
      return (
        <span className="svc-stack">
          <span className="svc-pill" style={{ background: base.bg, border: base.border, color: base.color }}>{base.label}</span>
          {isDepositReleased ? (
            <span className="svc-phase is-done"><span className="material-symbols-outlined" aria-hidden>check_circle</span>أُطلقت الوديعة</span>
          ) : (
            <a href={`/commercial/deposits?company=${t.company_id ?? ''}`} className="svc-phase is-wait" onClick={e => e.stopPropagation()}>
              <i aria-hidden />الوديعة قيد الإطلاق
            </a>
          )}
        </span>
      )
    }
    if (stStyle) {
      return <span className="svc-pill" style={{ background: stStyle.bg, border: stStyle.border, color: stStyle.color }}>{stStyle.label}</span>
    }
    if (isServiceValid) return <span className="svc-pill svc-pill--accent">{serviceLabel}</span>
    return <span className="svc-pill svc-pill--bad">سجل غير مكتمل</span>
  }

  const filteredRows = useMemo(() => {
    return localRows.filter(t => {
      const companyObj = t.company_id ? companyMap.get(t.company_id) || t.companies : t.companies
      const isRecordIncomplete = !companyObj?.name || !t.type || t.type === '—'

      if (onlyIncompleteFilter && !isRecordIncomplete) return false

      if (typeFilter && t.type !== typeFilter) return false
      if (statusFilter && t.status !== statusFilter) return false
      if (priorityFilter && t.priority !== priorityFilter) return false
      if (lawyerFilter) {
        const lawyerName = t.profiles?.name || (t as unknown as { assigned_lawyer_name?: string }).assigned_lawyer_name
        if (lawyerName !== lawyerFilter) return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const typeLabel = txType(t.type).label.toLowerCase()
        const desc = (t.description || '').toLowerCase()
        const clientName = (t.clients?.name || '').toLowerCase()
        const companyName = (companyObj?.name || '').toLowerCase()
        const haystack = `${typeLabel} ${desc} ${clientName} ${companyName}`
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [localRows, companyMap, typeFilter, statusFilter, priorityFilter, lawyerFilter, searchQuery, onlyIncompleteFilter])

  const clearFilters = () => {
    setSearchQuery('')
    setTypeFilter('')
    setStatusFilter('')
    setPriorityFilter('')
    setLawyerFilter('')
    setOnlyIncompleteFilter(false)
  }

  // Row Action Handlers
  const handleAssignLawyer = async (txId: string, lawyerId: string | null, lawyerName: string | null, companyId?: string | null) => {
    setLocalRows(prev =>
      prev.map(t => (t.id === txId ? { ...t, lawyer_id: lawyerId, profiles: lawyerName ? { id: lawyerId || '1', name: lawyerName } : null } as TransactionFull : t))
    )
    const res = await assignLawyerToTransactionAction(txId, lawyerId, lawyerName, companyId)
    if (res.success) {
      triggerToast('تم تعيين المحامي المكلف بنجاح')
      router.refresh()
    } else {
      triggerToast(res.error || 'تعذر تعيين المحامي')
    }
  }

  const handleArchive = async (txId: string) => {
    const reason = prompt('سبب أرشفة المعاملة:')
    if (reason === null) return
    setLocalRows(prev => prev.map(t => (t.id === txId ? { ...t, status: 'closed' as const } : t)))
    const res = await archiveTransactionAction(txId, reason || 'أرشفة من شريط الخيارات')
    if (res.success) {
      triggerToast('تمت أرشفة المعاملة بنجاح')
      router.refresh()
    }
  }

  const handleDelete = async (txId: string) => {
    if (!(await confirmAction({ title: 'حذف المعاملة نهائياً', message: 'لا يمكن التراجع عن هذا الإجراء بعد تنفيذه.', tone: 'danger', confirmText: 'حذف نهائي' }))) return
    setLocalRows(prev => prev.filter(t => t.id !== txId))
    const res = await deleteTransactionAction(txId)
    if (res.success) {
      triggerToast('تم حذف المعاملة بنجاح')
      router.refresh()
    }
  }

  const handleExportExcel = () => {
    if (!filteredRows.length) return
    const headers = ['اسم الشركة', 'نوع الخدمة', 'المحامي المكلف', 'المسؤول عن الشركة', 'الأولوية', 'حالة سير العمل', 'تاريخ المعاملة']
    const csvRows = [
      headers.join(','),
      ...filteredRows.map(t => {
        const comp = t.company_id ? companyMap.get(t.company_id) || t.companies : t.companies
        const name = comp?.name || (t.companies as { name?: string })?.name || '—'
        const sType = t.type ? txType(t.type).label : '—'
        const lawyer = t.profiles?.name || (t as unknown as { assigned_lawyer_name?: string }).assigned_lawyer_name || 'غير محدد'
        const pic = getPersonInCharge(comp)
        const pr = priorityOf(t.priority).label
        const st = t.status || 'new'
        const dt = formatDate(t.created_at)
        return [
          `"${name.replace(/"/g, '""')}"`,
          `"${sType.replace(/"/g, '""')}"`,
          `"${lawyer.replace(/"/g, '""')}"`,
          `"${(pic.name || '—').replace(/"/g, '""')}"`,
          `"${pr}"`,
          `"${st}"`,
          `"${dt}"`
        ].join(',')
      })
    ]
    const blob = new Blob(['\ufeff' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <PageHeader icon="work" tone="indigo" title={heading} subtitle="كل المعاملات التجارية وحالاتها والمحامين المكلفين بها" />

      {/* Toast Notification */}
      {toastMsg && (
        <Portal>
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 99999,
            backgroundColor: '#10b981',
            color: '#ffffff',
            padding: '10px 18px',
            borderRadius: '10px',
            fontWeight: 600,
            fontSize: '13px',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.15)',
          }}
        >
          {toastMsg}
        </div>
        </Portal>
      )}

      {/* Incomplete Records Warning Banner */}
      {incompleteCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center justify-between flex-wrap gap-3 font-semibold text-xs shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-amber-400">warning</span>
            <span>
              تنبيه سلامة البيانات: يرجى الملاحظة أنه يوجد <strong className="text-amber-200 num">{incompleteCount}</strong> سجل غير مكتمل (ينقصه اسم الشركة أو نوع الخدمة).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyIncompleteFilter(!onlyIncompleteFilter)}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold transition ${
              onlyIncompleteFilter
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                : 'bg-transparent text-amber-400 border-amber-500/40 hover:bg-amber-500/15'
            }`}
          >
            {onlyIncompleteFilter ? 'عرض جميع السجلات' : 'تصفية السجلات غير المكتملة فقط'}
          </button>
        </div>
      )}

      {/* Toolbar with Search, Filters & Action Button */}
      <div className="bg-[var(--surface-glass)] p-3 sm:p-4 rounded-[20px] border border-[var(--border)] shadow-xs flex flex-col gap-3">
        {/* Row 1: Search Bar & Primary Actions */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          <div className="relative flex-1 min-w-[200px]">
            <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-[18px] text-[var(--text-3)] pointer-events-none">
              search
            </span>
            <input
              type="text"
              style={{ paddingRight: '44px', paddingLeft: '36px' }}
              className="w-full h-10 search-input rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] focus:border-[var(--accent)] focus:bg-[var(--surface)] text-xs font-medium text-[var(--text)] placeholder:text-[var(--text-3)] transition-all outline-none"
              placeholder="ابحث بالشركة، المحامي، أو الملاحظات..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[var(--surface-3)] text-[var(--text-3)] hover:text-[var(--text)] text-[10px] flex items-center justify-center cursor-pointer"
                title="مسح البحث"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-xs shrink-0 cursor-pointer"
            onClick={handleExportExcel}
            title="تصدير جدول المعاملات إلى ملف بيانات إكسل"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>تصدير ملف إكسل</span>
          </button>

          {(searchQuery || typeFilter || statusFilter || priorityFilter || lawyerFilter) && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-10 px-3 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-3)] hover:text-rose-500 font-bold text-xs flex items-center justify-center gap-1.5 transition border border-[var(--line-soft)] shrink-0 cursor-pointer"
              title="إعادة تعيين جميع الفلاتر"
            >
              <span className="material-symbols-outlined text-[16px]">filter_alt_off</span>
              <span>مسح الفلاتر</span>
            </button>
          )}
        </div>

        {/* Row 2: Four Filter Select Dropdowns in Responsive Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <select
            className="h-9 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)] focus:border-[var(--accent)] transition outline-none cursor-pointer"
            aria-label="تصفية حسب نوع الخدمة"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="">كل أنواع الخدمات</option>
            {TX_TYPES.map(t => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>

          <select
            className="h-9 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)] focus:border-[var(--accent)] transition outline-none cursor-pointer"
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">كل الحالات</option>
            {WORKFLOW_STATUS_LIST.map(s => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>

          <select
            className="h-9 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)] focus:border-[var(--accent)] transition outline-none cursor-pointer"
            aria-label="تصفية حسب الأولوية"
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
          >
            <option value="">كل الأولويات</option>
            {PRIORITIES.map(p => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>

          <select
            className="h-9 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)] focus:border-[var(--accent)] transition outline-none cursor-pointer"
            aria-label="تصفية حسب المحامي"
            value={lawyerFilter}
            onChange={e => setLawyerFilter(e.target.value)}
          >
            <option value="">كل المحامين المكلفين</option>
            {lawyerList.map(l => (
              <option key={l.id} value={l.name}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. Main Transactions Interactive Table */}
      <DataPanel icon="table_rows" title={view === 'board' ? 'لوحة المعاملات' : 'جدول المعاملات التجارية'} subtitle="متابعة كافة معاملات وحركات الشركات وقسم المحدودة" count={filteredRows.length} total={localRows.length} unit="معاملة" actions={
          <div className="view-switch" role="group" aria-label="طريقة العرض">
            <button type="button" className={view === 'table' ? 'is-on' : ''} aria-pressed={view === 'table'} onClick={() => switchView('table')}>
              <span className="material-symbols-outlined" aria-hidden>table_rows</span>جدول
            </button>
            <button type="button" className={view === 'board' ? 'is-on' : ''} aria-pressed={view === 'board'} onClick={() => switchView('board')}>
              <span className="material-symbols-outlined" aria-hidden>view_kanban</span>لوحة
            </button>
          </div>
        }>
        

        {!localRows.length ? (
          <Empty
            icon="brief"
            title="لا توجد معاملات مسجلة بعد"
            text="ستظهر هنا كل المعاملات المسجلة في القسم التجاري فور إضافتها."
          />
        ) : !filteredRows.length ? (
          <div className="py-14 px-6 text-center text-sm font-semibold text-[var(--text-3)]">
            لا توجد معاملات مطابقة للفلاتر المحددة.
          </div>
        ) : view === 'board' ? (
          <TxBoard rows={filteredRows} />
        ) : (
          <>
          {/* الموبايل: بطاقات مصمّمة بدل الجدول المكدّس */}
          <TransactionCards
            filteredRows={filteredRows}
            companyMap={companyMap}
            getPersonInCharge={getPersonInCharge}
            activeMenuTx={activeMenuTx}
            openTxMenu={openTxMenu}
            renderService={renderService}
            setAssignLawyerTx={setAssignLawyerTx}
          />
          <div className="overflow-x-auto w-full txm-table">
            <TransactionsTable
              filteredRows={filteredRows}
              companyMap={companyMap}
              getPersonInCharge={getPersonInCharge}
              renderService={renderService}
              openTxMenu={openTxMenu}
              activeMenuTx={activeMenuTx}
            />
          </div>
          </>
        )}
      </DataPanel>

      {/* Floating Actions Menu Portal (Floats smoothly above all containers) */}
      {activeMenuTx && menuCoords && typeof document !== 'undefined' && createPortal(
        <>
          {/* Dismiss Backdrop */}
          <div
            className="fixed inset-0 z-[999998] bg-black/10 sm:bg-transparent"
            onClick={() => {
              setActiveMenuTx(null)
              setMenuCoords(null)
            }}
          />

          {/* Floating Dropdown Card */}
          <div
            ref={menuRef}
            className="menu-pop fixed z-[999999] min-w-[200px] max-w-[90vw] bg-[var(--surface)] border border-[var(--glass-border)] rounded-2xl shadow-2xl p-1.5 text-right flex flex-col gap-1 backdrop-blur-2xl animate-scale-in"
            role="menu"
            style={{
              top: `${menuCoords.top}px`,
              left: `${menuCoords.left}px`,
            }}
            onClick={e => e.stopPropagation()}
            dir="rtl"
          >
            {/* Open / 360 */}
            <button
              type="button"
              onClick={() => {
                const cur = activeMenuTx
                setActiveMenuTx(null)
                setMenuCoords(null)
                if (cur.type === 'formation' || cur.type === 'tasis') {
                  if (cur.company_id) {
                    router.push(`/commercial/companies?id=${cur.company_id}`)
                  } else {
                    setEditTx(cur)
                  }
                } else if (cur.company_id) {
                  router.push(`/commercial/companies/${cur.company_id}`)
                } else {
                  setEditTx(cur)
                }
              }}
              role="menuitem"
              className="menu-item flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-[var(--accent)]">visibility</span>
              <span>{activeMenuTx.type === 'formation' || activeMenuTx.type === 'tasis' ? 'فتح تفاصيل وسير عمل التأسيس' : 'فتح تفاصيل الشركة'}</span>
            </button>

            {/* Edit / Fix Record */}
            <button
              type="button"
              onClick={() => {
                const cur = activeMenuTx
                setActiveMenuTx(null)
                setMenuCoords(null)
                setEditTx(cur)
              }}
              role="menuitem"
              className="menu-item flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-500">edit_note</span>
              <span>{(!activeMenuTx.company_id || !activeMenuTx.type) ? 'تصحيح وإكمال السجل' : 'تعديل المعاملة'}</span>
            </button>

            {/* Assign Lawyer */}
            <button
              type="button"
              onClick={() => {
                const cur = activeMenuTx
                setActiveMenuTx(null)
                setMenuCoords(null)
                setAssignLawyerTx(cur)
              }}
              role="menuitem"
              className="menu-item flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-[var(--accent)]">person_add</span>
              <span>تعيين المحامي المسؤول</span>
            </button>

            {/* Archive */}
            <button
              type="button"
              onClick={() => {
                const id = activeMenuTx.id
                setActiveMenuTx(null)
                setMenuCoords(null)
                handleArchive(id)
              }}
              role="menuitem"
              className="menu-item flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-2)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-slate-400">archive</span>
              <span>أرشفة المعاملة</span>
            </button>

            <div className="h-[1px] bg-[var(--line-soft)] my-0.5" />

            {/* Delete */}
            <button
              type="button"
              onClick={() => {
                const id = activeMenuTx.id
                setActiveMenuTx(null)
                setMenuCoords(null)
                handleDelete(id)
              }}
              role="menuitem"
              className="menu-item flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-rose-500">delete</span>
              <span>حذف المعاملة</span>
            </button>
          </div>
        </>,
        document.body
      )}

      {/* Add Transaction Modal */}
      <AddTransactionModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        companies={companies}
        lawyers={lawyerList}
      />

      {/* Assign Lawyer Modal */}
      {assignLawyerTx && (
        <AssignLawyerModal
          setAssignLawyerTx={setAssignLawyerTx}
          assignLawyerTx={assignLawyerTx}
          lawyerList={lawyerList}
          handleAssignLawyer={handleAssignLawyer}
        />
      )}

      {/* نافذة تعديل وتصحيح المعاملة — التصميم الموحّد الحديث */}
      {editTx && (
        <TransactionEditModal
          setEditTx={setEditTx}
          editTx={editTx}
          setLocalRows={setLocalRows}
          companyMap={companyMap}
          triggerToast={triggerToast}
          router={router}
          companies={companies}
          getPersonInCharge={getPersonInCharge}
          lawyerList={lawyerList}
          handleDelete={handleDelete}
        />
      )}
    </div>
  )
}
