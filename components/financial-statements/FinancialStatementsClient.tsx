'use client'

import { baghdadDay } from '@/lib/date'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { useState, useEffect, useCallback } from 'react'
import { Portal } from '@/components/ui/Portal'
import { useOpenOnNewParam } from '@/lib/hooks/useOpenOnNewParam'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { isFSComplete } from '@/lib/financial-statements/completion'
import { PageHeader } from '@/components/ui/PageHeader'
import { KpiCard } from '@/components/ui/KpiCard'
import { confirmAction, runAction, showError } from '@/components/ui/ConfirmDialog'
import { DataPanel } from '@/components/ui/DataPanel'
import { Icon } from '@/components/ui/Icon'
import { formatMoney } from '@/lib/constants'
import {
getFinancialStatementsAction,
getFSContactStatusesAction,
updateFSContactStatusAction,
deleteFinancialStatementAction,
markStatementSubmittedAction,
markStatementTaxSubmittedAction,
markStatementRegistrarSubmittedAction,
} from '@/app/(app)/commercial/financial-statements/actions'
import {
calculateRequiredFSForCompanies,
isCompanyNewAndExempt,
FS_CONTACT_STATUS_LABELS
} from '@/lib/financial-statements/erp'
import { calculateFSState } from '@/lib/financial-statements/calc'
import type { Company, FinancialStatement, FSContactStatus } from '@/types/database'
import { usePermissions } from '@/lib/context/UserRoleContext'
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const CompanyFSDetailsModal = dynamic(() => import('@/components/financial-statements/CompanyFSDetailsModal'), { ssr: false })
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const AddFinancialStatementModal = dynamic(() => import('@/components/financial-statements/AddFinancialStatementModal'), { ssr: false })

interface Props {
  companies: Company[]
}

interface GroupedCompanyFS {
  companyId: string
  companyName: string
  companyObj?: Company
  statements: FinancialStatement[]
  yearsCount: number
  latestYear: number | string
  totalPenalty: number
  overallStatusLabel: string
  overallTagClass: string
}

export default function FinancialStatementsClient({ companies = [] }: Props) {
  const { can } = usePermissions()
  const canCreateFS = can('financial_statements', 'create')
  const canSubmitFS = can('financial_statements', 'submit')
  const canDeleteFS = can('financial_statements', 'delete')
  const [statements, setStatements] = useState<FinancialStatement[]>([])
  const [contactStatuses, setContactStatuses] = useState<Record<string, FSContactStatus>>({})
  const [loading, setLoading] = useState(true)

  const [activeTab, setActiveTab] = useState<'grouped' | 'required' | 'contact'>('grouped')
  const [contactFilter, setContactFilter] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const triggerToast = (msg: string) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 4000)
  }

  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  // فتح نافذة الإضافة من رابط ‎?new=1 (الإجراءات السريعة في لوحة التحكم)
  useOpenOnNewParam(() => setIsAddModalOpen(true))
  const [modalCompanyId, setModalCompanyId] = useState<string | undefined>()
  const [editingStatement, setEditingStatement] = useState<FinancialStatement | null>(null)

  // Company Details Modal State
  const [selectedFSCompany, setSelectedFSCompany] = useState<GroupedCompanyFS | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [fsRes, csRes] = await Promise.all([
      getFinancialStatementsAction(),
      getFSContactStatusesAction(),
    ])
    setLoading(false)
    if (fsRes.success) setStatements(fsRes.data)
    if (csRes.success) setContactStatuses(csRes.data as Record<string, FSContactStatus>)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ERP Engine calculation for required statements
  const requiredItems = calculateRequiredFSForCompanies(companies, statements, contactStatuses)

  // Group statements strictly ONE ROW PER COMPANY for the main table
  const groupedCompanyMap = new Map<string, GroupedCompanyFS>()

  // 1. Group completed/added statements
  statements.forEach(st => {
    const key = st.company_id || st.company_name || 'unknown'
    const name = st.company_name || companies.find(c => c.id === st.company_id)?.name || 'شركة'
    const coObj = companies.find(c => c.id === st.company_id)

    if (!groupedCompanyMap.has(key)) {
      groupedCompanyMap.set(key, {
        companyId: st.company_id,
        companyName: name,
        companyObj: coObj,
        statements: [],
        yearsCount: 0,
        latestYear: '—',
        totalPenalty: 0,
        overallStatusLabel: 'منجزة ✓',
        overallTagClass: 'tag-ok',
      })
    }

    const group = groupedCompanyMap.get(key)!
    group.statements.push(st)
  })

  // 2. Add companies with required statements that may not have records yet
  companies.forEach(co => {
    if (!groupedCompanyMap.has(co.id)) {
      groupedCompanyMap.set(co.id, {
        companyId: co.id,
        companyName: co.name,
        companyObj: co,
        statements: [],
        yearsCount: 0,
        latestYear: co.last_completed_fs_year || '—',
        totalPenalty: 0,
        overallStatusLabel: 'قيد المتابعة',
        overallTagClass: 'tag-blue',
      })
    }
  })

  // 3. Process grouped stats per company
  const groupedCompanies: GroupedCompanyFS[] = Array.from(groupedCompanyMap.values()).map(group => {
    const years = group.statements.map(s => s.year)
    const yearsCount = group.statements.length
    const latestYear = years.length > 0 ? Math.max(...years) : (group.companyObj?.last_completed_fs_year || '—')

    let totalPenalty = 0
    let hasPenalty = false
    let hasLate = false
    let hasOpen = false // سنة غير مكتملة (غير مسلّمة للدائرتين)

    const rowYears = new Set(group.statements.map(s => s.year))
    group.statements.forEach(s => {
      const calc = calculateFSState(s)
      totalPenalty += calc.penaltyAmount
      if (isFSComplete(s)) return
      hasOpen = true
      if (calc.status === 'penalty_running' || calc.status === 'penalty_max') hasPenalty = true
      else if (calc.status === 'overdue') hasLate = true
    })

    // السنوات المطلوبة التي لا سجل لها بعد (المسجّلة حُسبت أعلاه — لا تكرار للغرامة)
    const coRequired = requiredItems.filter(r => r.companyId === group.companyId && !rowYears.has(r.requiredYear))
    coRequired.forEach(r => {
      totalPenalty += r.penaltyAmount
      hasOpen = true
      if (r.status === 'penalty_running' || r.status === 'penalty_max') hasPenalty = true
      else if (r.status === 'overdue') hasLate = true
    })

    let overallStatusLabel = 'منجزة ✓'
    let overallTagClass = 'tag-ok'

    if (hasPenalty) {
      overallStatusLabel = 'خاضعة للغرامة'
      overallTagClass = 'tag-bad'
    } else if (hasLate) {
      overallStatusLabel = 'متأخرة'
      overallTagClass = 'tag-bad'
    } else if (hasOpen) {
      overallStatusLabel = 'قيد المتابعة'
      overallTagClass = 'tag-warn'
    } else if (yearsCount === 0) {
      if (group.companyObj && isCompanyNewAndExempt(group.companyObj)) {
        overallStatusLabel = 'شركة جديدة (معفاة)'
        overallTagClass = 'tag-blue'
      } else {
        overallStatusLabel = 'لم تُقدَّم ميزانية'
        overallTagClass = 'tag-gray'
      }
    }

    return {
      ...group,
      yearsCount,
      latestYear,
      totalPenalty,
      overallStatusLabel,
      overallTagClass,
    }
  }).sort((a, b) => b.totalPenalty - a.totalPenalty || b.yearsCount - a.yearsCount)

  // Overall KPI Metrics
  const totalRequired = requiredItems.length
  const totalPenalties = requiredItems.filter(x => x.status === 'penalty_running' || x.status === 'penalty_max')
  const nearDeadline = requiredItems.filter(x => x.status === 'due_soon' || x.status === 'overdue')
  const totalPenaltyAmount = requiredItems.reduce((acc, curr) => acc + curr.penaltyAmount, 0)

  const handleContactStatusChange = async (companyId: string, year: number, newStatus: FSContactStatus) => {
    const key = `${companyId}_${year}`
    const previous = contactStatuses[key]
    setContactStatuses(prev => ({ ...prev, [key]: newStatus }))
    const res = await updateFSContactStatusAction(companyId, year, newStatus)
    if (!res.success) {
      setContactStatuses(prev => ({ ...prev, [key]: previous }))
      void showError(res.error || 'تعذّر حفظ حالة التواصل', 'الحسابات الختامية')
    }
  }

  const handleDelete = async (id: string) => {
    if (!(await confirmAction({ title: 'حذف سجل الميزانية', tone: 'danger' }))) return
    await runAction(deleteFinancialStatementAction(id), 'الحسابات الختامية · الحذف')
    loadData()
  }

  const handleMarkSubmitted = async (id: string) => {
    if (!(await confirmAction({ title: 'تسجيل تقديم الميزانية', message: 'سيُسجَّل تقديم الميزانية اليوم لكلا الدائرتين: الضرائب ومسجل الشركات.', tone: 'primary', confirmText: 'تسجيل' }))) return
    await runAction(markStatementSubmittedAction(id), 'الحسابات الختامية · تسجيل التسليم')
    loadData()
  }

  const handleMarkTaxSubmitted = async (id: string) => {
    if (!(await confirmAction({ title: 'تسليم الميزانية للضرائب', message: 'سيُسجَّل تسليم الميزانية اليوم للهيئة العامة للضرائب.', tone: 'primary', confirmText: 'تسجيل' }))) return
    await runAction(markStatementTaxSubmittedAction(id), 'الحسابات الختامية · تسجيل التسليم')
    loadData()
  }

  const handleMarkRegistrarSubmitted = async (id: string) => {
    if (!(await confirmAction({ title: 'تسليم الميزانية لمسجل الشركات', message: 'سيُسجَّل تسليم الميزانية اليوم لدائرة تسجيل الشركات.', tone: 'primary', confirmText: 'تسجيل' }))) return
    await runAction(markStatementRegistrarSubmittedAction(id), 'الحسابات الختامية · تسجيل التسليم')
    loadData()
  }

  // بحث نصّي على قائمة الشركات المجمّعة (الاسم أو أي سنة ماليّة)
  const q = searchTerm.trim().toLowerCase()
  const visibleGrouped = q
    ? groupedCompanies.filter(item =>
        item.companyName.toLowerCase().includes(q) ||
        item.statements.some(s => String(s.year).includes(q)) ||
        String(item.latestYear).includes(q),
      )
    : groupedCompanies

  const handleExportExcel = () => {
    if (!groupedCompanies.length) { triggerToast('لا توجد سجلات لتصديرها'); return }
    const headers = ['الشركة', 'عدد سنوات الميزانيات', 'آخر سنة ماليّة', 'الحالة العامة', 'إجمالي الغرامة (د.ع)']
    const csvRows = [
      headers.join(','),
      ...visibleGrouped.map(item => [
        `"${(item.companyName || '—').replace(/"/g, '""')}"`,
        item.yearsCount,
        `"${item.latestYear}"`,
        `"${item.overallStatusLabel.replace(/[✓⚠]/g, '').trim()}"`,
        item.totalPenalty || 0,
      ].join(',')),
    ]
    const blob = new Blob(['﻿' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `financial_statements_${baghdadDay()}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    triggerToast(`تم تصدير ${visibleGrouped.length} سجلاً إلى ملف Excel`)
  }

  return (
    <div className="flex flex-col gap-6 w-full animate-fade-in-up">
      <PageHeader
        icon="receipt_long"
        tone="rose"
        title="الحسابات الختامية"
        subtitle="متابعة ميزانيات وسجلات الحسابات الختامية وضرائب الشركات"
        actions={
          <>
<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleExportExcel}
            className="btn btn-ghost cursor-pointer"
            style={{ padding: '8px 16px', fontSize: 'var(--fs-2)' }}
            title="تصدير سجل الحسابات الختامية إلى ملف بيانات إكسل"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 'var(--fs-5)' }}>download</span>
            <span>تصدير ملف إكسل</span>
          </button>
          {canCreateFS && (
            <button
              type="button"
              onClick={() => {
                setEditingStatement(null)
                setModalCompanyId(undefined)
                setIsAddModalOpen(true)
              }}
              className="btn btn-primary"
              style={{ padding: '8px 16px', fontSize: 'var(--fs-2)' }}
            >
              <Icon name="plus" />
              <span>إضافة حسابات ختامية</span>
            </button>
          )}
        </div>
          </>
        }
      />

      {/* شريط البحث */}
      <div style={{ position: 'relative', maxWidth: '420px' }}>
        <span
          className="material-symbols-outlined"
          style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: 'var(--fs-5)', color: 'var(--text-3)', pointerEvents: 'none' }}
        >
          search
        </span>
        <input aria-label="ابحث باسم الشركة أو السنة الماليّة"
          type="text"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          placeholder="ابحث باسم الشركة أو السنة الماليّة..."
          className="input search-input"
          style={{ paddingRight: '48px', paddingLeft: '16px' }}
        />
      </div>

      {/* المؤشرات — البطاقة الموحدة */}
      <div className="kpi-grid cols-4">
        <KpiCard featured label="الشركات المكلّف بها" value={groupedCompanies.length} icon="corporate_fare" tone="blue" hint="شركات بالحسابات الختامية" onClick={() => setActiveTab('grouped')} />
        <KpiCard label="ميزانيات مستحقة" value={totalRequired} icon="receipt_long" tone="indigo" hint="للسنة الحالية" onClick={() => setActiveTab('grouped')} />
        <KpiCard label="تقترب المهلة (7/10)" value={nearDeadline.length} icon="schedule" tone="amber" hint="خلال الأيام القادمة" alert={false} onClick={() => setActiveTab('grouped')} />
        <KpiCard
          label="خاضعة للغرامة"
          value={totalPenalties.length}
          icon="gavel"
          tone="rose"
          alert={totalPenalties.length > 0}
          hint={totalPenalties.length ? `غرامة: ${formatMoney(totalPenaltyAmount)}` : 'لا غرامات حالياً'}
          onClick={() => setActiveTab('grouped')}
        />
      </div>

      {/* Tabs Navigation */}
      <div className="fs-tabs" style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('grouped')}
          aria-pressed={activeTab === 'grouped'}
            className={`btn btn-ghost${activeTab === 'grouped' ? ' is-on' : ''}`}
          style={{ fontSize: 'var(--fs-2)' }}
        >
          سجل الشركات الرئيسي ({groupedCompanies.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('required')}
          aria-pressed={activeTab === 'required'}
            className={`btn btn-ghost${activeTab === 'required' ? ' is-on' : ''}`}
          style={{ fontSize: 'var(--fs-2)' }}
        >
          الميزانيات المستحقة تلقائياً ({requiredItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('contact')}
          aria-pressed={activeTab === 'contact'}
            className={`btn btn-ghost${activeTab === 'contact' ? ' is-on' : ''}`}
          style={{ fontSize: 'var(--fs-2)' }}
        >
          متابعة التواصل والاتصال
        </button>
      </div>

      {/* Tab 1: Grouped Main Table (Strictly ONE Row Per Company) */}
      {activeTab === 'grouped' && (
        <DataPanel icon="account_balance" title="سجل الشركات والحسابات الختامية" subtitle="سنة واحدة لكل شركة مع حالة الميزانيات والغرامات" count={visibleGrouped.length} total={groupedCompanies.length} unit="شركة">
          

          {loading ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-3)' }}>جاري تحميل الحسابات الختامية...</div>
          ) : visibleGrouped.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-3)' }}>
              {searchTerm.trim() ? 'لا توجد شركة تطابق بحثك.' : 'لا توجد سجلات ميزانيات مضافة حالياً.'}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="stackable" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-2)' }}>
                <thead>
                  <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--line)' }}>
                    <th style={{ padding: '12px 16px', textAlign: 'right' }}>الشركة</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center' }}>عدد سنوات الميزانيات</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center' }}>آخر سنة ماليّة</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center' }}>الحالة العامة</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center' }}>حالة الغرامة</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left' }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleGrouped.map(item => (
                    <tr
                      key={item.companyId || item.companyName}
                      className="id-row"
                      style={{ borderBottom: '1px solid var(--line-soft)' }}
                      onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) setSelectedFSCompany(item) }}
                      title="عرض سجل الحسابات الختامية"
                    >
                      <td style={{ padding: '16px 16px', fontWeight: 500 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: 'var(--r-sm)',
                              background: 'var(--tile)',
                              color: 'var(--on-tile)',
                              display: 'grid',
                              placeItems: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <span className="material-symbols-outlined text-xl">domain</span>
                          </div>
                          {item.companyId ? (
                            <Link href={`/commercial/companies/${item.companyId}`} className="id-co-link" style={{ color: 'var(--text)', fontWeight: 500, fontSize: 'var(--fs-3)' }} title="فتح الملف الشامل للشركة">
                              {item.companyName}
                            </Link>
                          ) : (
                            <span style={{ color: 'var(--text)', fontWeight: 500, fontSize: 'var(--fs-3)' }}>{item.companyName}</span>
                          )}
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 500 }}>
                        {item.yearsCount > 0 ? `${item.yearsCount} سنوات` : 'لا يوجد'}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 500, color: 'var(--text)' }}>
                        {item.latestYear}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span className={`tag ${item.overallTagClass}`}>
                          {item.overallStatusLabel}
                        </span>
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center', color: item.totalPenalty > 0 ? 'var(--bad)' : 'var(--text-3)', fontWeight: item.totalPenalty > 0 ? 700 : 400 }}>
                        {item.totalPenalty > 0 ? formatMoney(item.totalPenalty) : 'لا يوجد'}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'left' }}>
                        <div className="id-actions">
                        {item.companyId && !item.companyId.startsWith('custom_') && <NudgeButton iconOnly record={{ kind: 'fs', id: item.companyId }} />}
                        <button type="button" onClick={() => setSelectedFSCompany(item)} className="id-icon-btn" title="عرض سجل الحسابات الختامية" aria-label="عرض سجل الحسابات الختامية">
                          <span className="material-symbols-outlined" aria-hidden>chevron_left</span>
                        </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DataPanel>
      )}

      {/* Tab 2: Required Statements (ERP Engine) */}
      {activeTab === 'required' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 16px', background: 'var(--surface-2)', borderBottom: '1px solid var(--line-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 'var(--fs-3)', fontWeight: 500, color: 'var(--text)' }}>
              قائمة الميزانيات المطلوبة والمستحقة حسب نظام التتبع التلقائي
            </span>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
              المهلة القانونية: 7 تشرين الأول (07/10) لكل سنة مالية
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="stackable" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-2)' }}>
              <thead>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--line)' }}>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>الشركة المعنية</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center' }}>السنة المطلوبة</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center' }}>الموعد النهائي</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center' }}>حالة المهلة والغرامة</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center' }}>متابعة التواصل</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left' }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {requiredItems.map(item => {
                  const groupItem = groupedCompanies.find(g => g.companyId === item.companyId)
                  return (
                    <tr key={`${item.companyId}_${item.requiredYear}`} style={{ borderBottom: '1px solid var(--line-soft)' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <button
                          type="button"
                          onClick={() => groupItem && setSelectedFSCompany(groupItem)}
                          style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 500, cursor: 'pointer', padding: 0, fontSize: 'var(--fs-2)' }}
                        >
                          {item.companyName}
                        </button>
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700, color: 'var(--accent)' }}>
                        السنة المالية {item.requiredYear}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center', color: 'var(--text-2)', fontWeight: 500 }}>
                        07/10/{item.requiredYear + 1}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span className={`tag ${item.tagClass}`}>
                          {item.statusLabel}
                        </span>
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <select
                          className="input"
                          value={item.contactStatus}
                          onChange={e => handleContactStatusChange(item.companyId, item.requiredYear, e.target.value as FSContactStatus)}
                          style={{ padding: '4px 8px', fontSize: 'var(--fs-1)', height: '30px', minWidth: '130px' }}
                        >
                          {Object.entries(FS_CONTACT_STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'left' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setModalCompanyId(item.companyId)
                            setEditingStatement(null)
                            setIsAddModalOpen(true)
                          }}
                          className="btn btn-go"
                          style={{ padding: '4px 12px', fontSize: 'var(--fs-1)' }}
                        >
                          + إضافة الميزانية
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Contact Tracking View */}
      {activeTab === 'contact' && (
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-4)' }}>تتبع الاتصال والتواصل مع العملاء</h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setContactFilter('all')}
                aria-pressed={contactFilter === 'all'}
            className={`btn btn-ghost${contactFilter === 'all' ? ' is-on' : ''}`}
                style={{ padding: '4px 12px', fontSize: 'var(--fs-1)' }}
              >
                الكل
              </button>
              {Object.entries(FS_CONTACT_STATUS_LABELS).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setContactFilter(k)}
                  aria-pressed={contactFilter === k}
            className={`btn btn-ghost${contactFilter === k ? ' is-on' : ''}`}
                  style={{ padding: '4px 12px', fontSize: 'var(--fs-1)' }}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '12px' }}>
            {requiredItems
              .filter(item => contactFilter === 'all' || item.contactStatus === contactFilter)
              .map(item => (
                <div
                  key={`${item.companyId}_${item.requiredYear}`}
                  style={{
                    padding: '16px',
                    background: 'var(--surface-2)',
                    border: '1px solid var(--line-soft)',
                    borderRadius: 'var(--r-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: 'var(--fs-3)', color: 'var(--text)' }}>{item.companyName}</strong>
                    <span className={`tag ${FS_CONTACT_STATUS_LABELS[item.contactStatus].tagClass}`}>
                      {FS_CONTACT_STATUS_LABELS[item.contactStatus].label}
                    </span>
                  </div>

                  <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-2)' }}>
                    سنة الميزانية: <strong>{item.requiredYear}</strong> — الموعد: <strong>07/10/{item.requiredYear}</strong>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--line-soft)' }}>
                    <span className={`tag ${item.tagClass}`}>{item.statusLabel}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setModalCompanyId(item.companyId)
                        setEditingStatement(null)
                        setIsAddModalOpen(true)
                      }}
                      className="btn btn-go"
                      style={{ padding: '4px 8px', fontSize: 'var(--fs-1)' }}
                    >
                      + ثبت الميزانية
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Add / Edit Financial Statement Modal */}
      {isAddModalOpen && (
        <AddFinancialStatementModal
          isOpen={isAddModalOpen}
          onClose={() => {
            setIsAddModalOpen(false)
            setEditingStatement(null)
            loadData()
          }}
          companies={companies}
          initialCompanyId={modalCompanyId}
          editingStatement={editingStatement}
        />
      )}

      {/* Company Financial Statements Details Flyout Modal */}
      {selectedFSCompany && (
        <CompanyFSDetailsModal
          company={selectedFSCompany.companyObj || ({ id: selectedFSCompany.companyId, name: selectedFSCompany.companyName } as Company)}
          statements={selectedFSCompany.statements}
          requiredItems={requiredItems.filter(r => r.companyId === selectedFSCompany.companyId)}
          isOpen={Boolean(selectedFSCompany)}
          onClose={() => setSelectedFSCompany(null)}
          onAddYear={() => {
            setModalCompanyId(selectedFSCompany.companyId)
            setEditingStatement(null)
            setIsAddModalOpen(true)
          }}
          onEditYear={(statement) => {
            setEditingStatement(statement)
            setIsAddModalOpen(true)
          }}
          onDeleteYear={handleDelete}
          onMarkSubmitted={handleMarkSubmitted}
          onMarkTaxSubmitted={handleMarkTaxSubmitted}
          onMarkRegistrarSubmitted={handleMarkRegistrarSubmitted}
          canSubmit={canSubmitFS}
          canDelete={canDeleteFS}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <Portal>
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 99999,
            backgroundColor: 'var(--ok-fill)',
            color: 'var(--on-fill)',
            padding: '12px 16px',
            borderRadius: 'var(--r-sm)',
            fontWeight: 500,
            fontSize: 'var(--fs-2)',
            boxShadow: 'var(--sh-card)',
          }}
        >
          {toastMsg}
        </div>
        </Portal>
      )}
    </div>
  )
}
