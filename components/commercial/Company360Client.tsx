'use client'

import { dataUrlToBlob } from '@/components/ui/AttachmentField'
import { Portal } from '@/components/ui/Portal'

import { useState, useMemo, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { toast } from 'sonner'
import { Mi } from '@/components/ui/Mi'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { formatMoney, formatDate, formatNumberWithCommas } from '@/lib/constants'
import { Icon } from '@/components/ui/Icon'
import { WorkflowStatus } from '@/components/ui/WorkflowStatus'
import { calculateCompanyStatus } from '@/lib/status-engine'
import CompanyClearance from '@/components/clearance/CompanyClearance'
import { checkClearance } from '@/components/clearance/ClearanceAlert'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import type { CompanyWithWorkflow, FinancialStatement, DepositStage, CompanyIDRecord, ReminderItem, UserRole, AccountingBreakdown, Trademark, ViewCompanyTimeline, TaxAssessment } from '@/types/database'
import {
updateCompanyDetailsAction,
launchDepositWorkflowAction,
addCompanyDocumentAction,
addCompanyAuditLogAction,
advanceCompanyStepAction,
} from '@/app/(app)/commercial/companies/actions'
import { updateDepositStageStateAction, uploadCompanyBarcodeAction } from '@/app/(app)/commercial/deposits/actions'
import { updateCompanyFSSettingsAction, createFinancialStatementAction } from '@/app/(app)/commercial/financial-statements/actions'
import { updateTransactionStatusAction } from '@/app/(app)/commercial/actions'
import { createTrademarkAction } from '@/app/(app)/commercial/trademarks/actions'
import ReminderModal from '@/components/reminders/ReminderModal'
import WorkflowTimelineMotion from '@/components/commercial/WorkflowTimelineMotion'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { useDragScroll } from '@/lib/hooks/useDragScroll'
import FinancialsSection from './company-file/FinancialsSection'
import TaxSection from './company-file/TaxSection'
import IdsSection, { ALL_ID_TYPES } from './company-file/IdsSection'
import DepositSection from './company-file/DepositSection'
import ShareholdersSection from './company-file/ShareholdersSection'
import BasicInfoForm from './company-file/BasicInfoForm'
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const AddIDModal = dynamic(() => import('@/components/commercial/AddIDModal'), { ssr: false })
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const AddFinancialStatementModal = dynamic(() => import('@/components/financial-statements/AddFinancialStatementModal'), { ssr: false })

interface Props {
  company: CompanyWithWorkflow
  ids: CompanyIDRecord[]
  financialStatements: FinancialStatement[]
  taxAssessments?: TaxAssessment[]
  deposit: { id: string; started_at: string; deposit_stages: DepositStage[] } | null
  documents: Array<{ id: string; name: string; category: string; url?: string; created_at: string }>
  trademarks: Trademark[]
  timeline: ViewCompanyTimeline[]
  reminders?: ReminderItem[]
  currentUserRole?: UserRole
}

const TIMELINE_EVENT_LABELS: Record<string, string> = {
  company_created: 'تأسيس',
  cert_issued: 'شهادة',
  deposit_started: 'وديعة',
  note: 'نشاط',
}

type TabType = 'all' | 'workflow' | 'basic' | 'shareholders' | 'manager' | 'deposit' | 'ids' | 'tax' | 'fs' | 'trademarks' | 'docs' | 'notes' | 'timeline'

export default function Company360Client({
  company,
  ids = [],
  financialStatements = [],
  taxAssessments = [],
  deposit,
  documents = [],
  trademarks = [],
  timeline = [],
}: Props) {
  const router = useRouter()
  const { can } = usePermissions()
  const canEdit = can('companies', 'edit')
  const canReleaseDeposit = can('deposits', 'release')
  const canCreateDeposit = can('deposits', 'create')
  const canManageIDs = can('government_ids', 'create')
  const canRenewIDs = can('government_ids', 'renew')

  const [activeTab, setActiveTab] = useState<TabType>('all')
  const navTabsScrollRef = useDragScroll<HTMLDivElement>({ speed: 1.4 })

  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Local Financial Statements Assignment State (Immediate Sync without refresh)
  const [isFsEnabled, setIsFsEnabled] = useState<boolean>(
    Boolean(company.financial_statements_enabled)
  )

  // إعادة المزامنة مع البيانات الحقيقية القادمة من الخادم بعد أي router.refresh()
  useEffect(() => {
    setIsFsEnabled(Boolean(company.financial_statements_enabled))
  }, [company.financial_statements_enabled])

  // Company Overview Form State
  const [name, setName] = useState(company.name || '')
  const [kind, setKind] = useState(company.kind || 'محدودة')
  const [capital, setCapital] = useState(company.capital ? formatNumberWithCommas(company.capital) : '')
  const [phone, setPhone] = useState(company.phone || '')
  const [activity, setActivity] = useState(company.activity || '')
  const [address, setAddress] = useState(company.address || '')
  const [certNo, setCertNo] = useState(company.cert_no || '')
  const [certDate, setCertDate] = useState(company.cert_date || '')
  const [companyStatusVal, setCompanyStatusVal] = useState(company.status || 'new')

  // Accounting Breakdown Form State
  const accNotes = (company.accounting_notes && typeof company.accounting_notes === 'object' ? company.accounting_notes : null) as AccountingBreakdown | null
  const [accountantFee, setAccountantFee] = useState(accNotes?.accountant_fee ? formatNumberWithCommas(accNotes.accountant_fee) : '')
  const [registrationFee, setRegistrationFee] = useState(accNotes?.registration_fee ? formatNumberWithCommas(accNotes.registration_fee) : '')
  const [govFee, setGovFee] = useState(accNotes?.gov_fee ? formatNumberWithCommas(accNotes.gov_fee) : '')
  const [otherExpenses, setOtherExpenses] = useState(accNotes?.other_expenses ? formatNumberWithCommas(accNotes.other_expenses) : '')

  // Modals state
  const [isFSModalOpen, setIsFSModalOpen] = useState(false)
  const [isIDModalOpen, setIsIDModalOpen] = useState(false)
  const [idModalType, setIdModalType] = useState<'importer_id' | 'tax_id' | 'planning_id' | 'chamber_id'>('importer_id')
  const [editingIDRecord, setEditingIDRecord] = useState<CompanyIDRecord | null>(null)
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)

  useModalBodyLock(isUploadModalOpen, () => setIsUploadModalOpen(false))

  // Upload document form state
  const [docName, setDocName] = useState('')
  const [docCategory, setDocCategory] = useState('Formation')

  // Trademark form state
  const [isTrademarkFormOpen, setIsTrademarkFormOpen] = useState(false)
  const [tmName, setTmName] = useState('')
  const [tmRegNo, setTmRegNo] = useState('')

  const activeManagerObj = company.managers?.find(m => m.active) || company.managers?.[0]
  const activeManagerName = activeManagerObj?.name || company.manager || '—'
  const primaryShareholderName = company.shareholders?.[0]?.name || '—'
  const isDepositReleased = deposit?.deposit_stages?.every(s => s.state === 'done')
  const personInCharge = (company.status === 'established' || isDepositReleased) ? activeManagerName : primaryShareholderName

  // Centralized Calculated Status
  const calculatedStatus = calculateCompanyStatus({
    company: { ...company, financial_statements_enabled: isFsEnabled, status: companyStatusVal },
    depositStages: deposit?.deposit_stages,
    ids,
    financialStatements,
  })

  const handleSaveBasicInfo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canEdit) return

    setLoading(true)
    setMsg(null)

    const parseNum = (v: string) => parseFloat(v.replace(/[^0-9.]/g, '')) || 0

    const accounting_notes: AccountingBreakdown = {
      accountant_fee: parseNum(accountantFee),
      registration_fee: parseNum(registrationFee),
      gov_fee: parseNum(govFee),
      other_expenses: parseNum(otherExpenses),
    }

    const res = await updateCompanyDetailsAction(company.id, {
      name,
      kind,
      capital: parseNum(capital),
      phone,
      activity,
      address,
      cert_no: certNo,
      cert_date: certDate,
      accounting_notes,
    })

    await runAction(updateTransactionStatusAction(`tx_${company.id}`, companyStatusVal, company.id), 'الملف الشامل للشركة · الحفظ')

    setLoading(false)
    if (res.success && certDate && certDate !== company.cert_date) void checkClearance(company.id)
    if (res.success) {
      setMsg({ type: 'ok', text: 'تم حفظ وتحديث بيانات الشركة والتكاليف المالية بنجاح' })
      await runAction(addCompanyAuditLogAction(company.id, `تحديث البيانات الأساسية والمالية للشركة: ${name}`), 'الملف الشامل للشركة · الإضافة')
      router.refresh()
    } else {
      setMsg({ type: 'err', text: res.error || 'فشل التحديث' })
    }
  }

  const handleAssignOfficeFS = async () => {
    if (!canEdit) return
    const isCompanyEstablished = isDepositReleased || company.status === 'established' || Boolean(company.cert_date)
    if (!isCompanyEstablished) {
      setMsg({ type: 'err', text: 'ممنوع تكليف الحسابات الختامية للشركات قيد التأسيس.' })
      return
    }

    setLoading(true)
    setMsg(null)
    const currentYear = new Date().getFullYear()

    const res = await updateCompanyFSSettingsAction(company.id, { financial_statements_enabled: true })

    if (!res.success) {
      setLoading(false)
      setMsg({ type: 'err', text: res.error || 'تعذر تكليف المكتب بالحسابات الختامية' })
      return
    }

    await runAction(createFinancialStatementAction({ company_id: company.id, year: currentYear }), 'الملف الشامل للشركة · الإضافة')

    // Confirmed by the server — safe to reflect immediately, button disappears without a page reload
    setIsFsEnabled(true)
    setLoading(false)
    setMsg({ type: 'ok', text: 'تم تكليف المكتب بالحسابات الختامية بنجاح وبدء مسار الميزانيات' })
    router.refresh()
  }

  const handleStepComplete = async (stepId: string, stepOrder: number) => {
    if (!canEdit) return
    setLoading(true)
    try {
      const res = await advanceCompanyStepAction(stepId, 'doing')
      if (res.success) {
        setMsg({ type: 'ok', text: `تم إكمال الخطوة ${stepOrder} بنجاح!` })
        router.refresh()
      } else {
        setMsg({ type: 'err', text: res.error || 'تعذر تحديث حالة الخطوة' })
      }
    } catch (err: unknown) {
      setMsg({ type: 'err', text: (err instanceof Error && err.message) || 'تعذر تحديث حالة الخطوة' })
    } finally {
      setLoading(false)
    }
  }

  const handleStepRevert = async (stepId: string, stepOrder: number) => {
    if (!canEdit) return
    setLoading(true)
    try {
      const res = await advanceCompanyStepAction(stepId, 'done')
      if (res.success) {
        setMsg({ type: 'ok', text: `تمت إعادة فتح الخطوة ${stepOrder} للمتابعة!` })
        router.refresh()
      } else {
        setMsg({ type: 'err', text: res.error || 'تعذر إعادة فتح الخطوة' })
      }
    } catch (err: unknown) {
      setMsg({ type: 'err', text: (err instanceof Error && err.message) || 'تعذر إعادة فتح الخطوة' })
    } finally {
      setLoading(false)
    }
  }

  const handleReleaseDeposit = async () => {
    if (!canCreateDeposit) return
    if (!(await confirmAction({ title: 'إطلاق مسار الوديعة', message: 'سيبدأ مسار إطلاق الوديعة لهذه الشركة.', tone: 'primary', confirmText: 'إطلاق المسار' }))) return
    setLoading(true)
    const res = await launchDepositWorkflowAction(company.id)
    setLoading(false)
    if (res.success) {
      setMsg({ type: 'ok', text: '✓ تم إطلاق مسار الوديعة بنجاح! جاري الانتقال لقسم إطلاق الوديعة...' })
      setTimeout(() => {
        router.push(`/commercial/deposits?company=${company.id}`)
        void checkClearance(company.id)
      }, 500)
    } else {
      setMsg({ type: 'err', text: res.error || 'فشل إطلاق الوديعة' })
    }
  }

  const handleToggleDepositStage = async (stageId: string, newState: 'done' | 'idle') => {
    if (!canReleaseDeposit) return
    setLoading(true)
    await runAction(updateDepositStageStateAction(stageId, newState), 'الملف الشامل للشركة · الحفظ')
    setLoading(false)
    router.refresh()
  }

  const handleBarcodeUpload = async (stageId: string, file: File) => {
    if (!canReleaseDeposit) return
    setLoading(true)
    try {
      const compressImage = (f: File): Promise<string> => {
        return new Promise((resolve) => {
          const reader = new FileReader()
          reader.onload = e => {
            const img = new Image()
            img.onload = () => {
              const canvas = document.createElement('canvas')
              let width = img.width
              let height = img.height
              const maxDim = 800
              if (width > maxDim || height > maxDim) {
                if (width > height) {
                  height = Math.round((height * maxDim) / width)
                  width = maxDim
                } else {
                  width = Math.round((width * maxDim) / height)
                  height = maxDim
                }
              }
              canvas.width = width
              canvas.height = height
              const ctx = canvas.getContext('2d')
              if (ctx) {
                ctx.drawImage(img, 0, 0, width, height)
                resolve(canvas.toDataURL('image/jpeg', 0.82))
              } else {
                resolve(e.target?.result as string)
              }
            }
            img.onerror = () => resolve(e.target?.result as string)
            img.src = e.target?.result as string
          }
          reader.onerror = () => resolve('')
          reader.readAsDataURL(f)
        })
      }

      const dataUrl = await compressImage(file)
      await runAction(uploadCompanyBarcodeAction(stageId, company.id, dataUrlToBlob(dataUrl)), 'الملف الشامل للشركة · رفع الملف')
      setMsg({ type: 'ok', text: 'تم إطلاق الوديعة بنجاح' })
    } catch {
      setMsg({ type: 'err', text: 'حدث خطأ أثناء رفع الباركود' })
    } finally {
      setLoading(false)
      router.refresh()
    }
  }

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!docName.trim()) return

    setLoading(true)
    const res = await addCompanyDocumentAction(company.id, {
      name: docName,
      category: docCategory,
    })
    setLoading(false)
    if (res.success) {
      toast.success('تمت إضافة المستند')
      setIsUploadModalOpen(false)
      setDocName('')
      router.refresh()
    }
  }

  const openIDModal = (type: 'importer_id' | 'tax_id' | 'planning_id' | 'chamber_id', record?: CompanyIDRecord) => {
    if (!canManageIDs) return
    setIdModalType(type)
    setEditingIDRecord(record || null)
    setIsIDModalOpen(true)
  }

  // السجل الزمني الحقيقي — يأتي مباشرة من جدول company_timeline، الأحدث أولاً، مرقّم للعرض تصاعدياً
  const numberedTimelineEvents = useMemo(() => {
    const chronological = [...(timeline || [])].reverse()
    return chronological.map((ev, idx) => ({
      id: ev.id,
      num: idx + 1,
      title: ev.title,
      date: formatDate(ev.created_at),
      tag: TIMELINE_EVENT_LABELS[ev.event_type] || 'نشاط',
    }))
  }, [timeline])

  const handleAddTrademark = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tmName.trim()) return
    setLoading(true)
    const res = await createTrademarkAction({
      company_id: company.id,
      name: tmName,
      registration_no: tmRegNo,
    })
    setLoading(false)
    if (res.success) {
      toast.success('تمت إضافة العلامة التجارية')
      setIsTrademarkFormOpen(false)
      setTmName('')
      setTmRegNo('')
      router.refresh()
    } else {
      setMsg({ type: 'err', text: res.error || 'تعذر تسجيل العلامة التجارية' })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      
      {/* Top Navigation & RBAC Notice */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <Link href="/commercial/companies" style={{ color: 'var(--text-3)', fontSize: '13px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>← العودة لقائمة الشركات</span>
        </Link>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {!canEdit && (
            <span className="tag tag-warn" style={{ fontSize: '11px' }}>
              <Mi n="lock" />وضع العرض فقط (لست أدمن)
            </span>
          )}
          <WorkflowStatus
            status={companyStatusVal}
            entityId={company.id}
            entityType="company"
            readOnly={!canEdit}
            onStatusChange={(newSt) => setCompanyStatusVal(newSt)}
          />
        </div>
      </div>

      {/* 360 Company Card Header */}
      <div className="card card-pad" style={{ background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ flex: 'none', width: '56px', height: '56px', borderRadius: '16px', background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center' }}>
              <Icon name="build" style={{ width: '30px', height: '30px' }} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: 800, margin: 0, color: 'var(--text)' }}>{company.name}</h1>
                <span className="tag tag-blue">{company.kind || 'شركة'}</span>
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-3)', marginTop: '4px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                <span>رقم المهمة: <strong>{company.task_no || '—'}</strong></span>
                <span>المسؤول عن الشركة: <strong>{personInCharge}</strong></span>
                <span>رأس المال: <strong>{formatMoney(company.capital || 0)}</strong></span>
                <span>تثبيت الحسابات: <strong>{isFsEnabled ? 'مكلّف ✓' : 'غير مكلّف'}</strong></span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-3)' }}>حالة المعاملة:</label>
            <WorkflowStatus
              status={companyStatusVal}
              entityId={company.id}
              entityType="company"
              readOnly={!canEdit}
              onStatusChange={(newSt) => setCompanyStatusVal(newSt)}
            />
          </div>
        </div>
      </div>

      {/* Quick Action Navigation Bar (Drag Scrollable) */}
      <div ref={navTabsScrollRef} style={{ display: 'flex', gap: '6px', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px', overflowX: 'auto', userSelect: 'none' }} className="scrollbar-none">
        {([
          { id: 'all', label: 'عرض الكل (360°)' },
          { id: 'workflow', label: 'مخطط سير العمل' },
          { id: 'basic', label: '1. البيانات الأساسية والمالية' },
          { id: 'shareholders', label: '2. المساهمون' },
          { id: 'manager', label: '3. المدير المفوض' },
          { id: 'deposit', label: '4. إطلاق الوديعة' },
          { id: 'ids', label: '5. الهويات والرخص' },
          { id: 'tax', label: '6. التحاسب الضريبي' },
          { id: 'fs', label: '7. القوائم المالية' },
          { id: 'trademarks', label: '8. العلامات التجارية' },
          { id: 'docs', label: '9. المستندات' },
          { id: 'notes', label: '10. الملاحظات' },
          { id: 'timeline', label: '11. السجل والتايم لاين' },
        ] as const).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={`btn btn-ghost${activeTab === tab.id ? ' is-on' : ''}`}
            style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {msg && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--r-md)', background: msg.type === 'ok' ? 'var(--ok-soft)' : 'var(--bad-soft)', color: msg.type === 'ok' ? 'var(--ok)' : 'var(--bad)', fontSize: '13px', fontWeight: 600 }}>
          {msg.text}
        </div>
      )}

      {/* Interactive Workflow Stepper & Execution Engine */}
      {(activeTab === 'all' || activeTab === 'workflow') && (
        <WorkflowTimelineMotion
          steps={company.workflow_steps || []}
          onCompleteStep={handleStepComplete}
          onRevertStep={handleStepRevert}
          isEstablished={company.status === 'established' || Boolean(company.deposit_released) || Boolean(company.cert_date)}
          onTransferToDeposit={() => {
            setActiveTab('deposit')
            setMsg({
              type: 'ok',
              text: 'يرجى مراجعة وتحديث مرحلة إطلاق الوديعة المصرفية.',
            })
          }}
        />
      )}

      {/* Smart Company Summary — نظرة سريعة شاملة خلال ثوانٍ */}
      <div className="card card-pad" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', background: 'var(--surface-2)' }}>
        <div>
          <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: 700, marginBottom: '6px' }}>حالة الشركة</div>
          <span className={`tag ${calculatedStatus.tagClass}`} style={{ fontSize: '12.5px' }}>{calculatedStatus.label}</span>
        </div>

        <div>
          <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: 700, marginBottom: '6px' }}>الهويات والرخص</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {ALL_ID_TYPES.map(cat => {
              const has = ids.some(x => x.id_type === cat.type)
              return (
                <span key={cat.type} style={{ fontSize: '12px', color: has ? 'var(--ok)' : 'var(--text-3)' }}>
                  {has ? '✓' : '✗'} {cat.label}
                </span>
              )
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: 700, marginBottom: '6px' }}>التحاسب الضريبي</div>
          {taxAssessments.length === 0 ? (
            <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>غير متحاسبة بعد</span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {[...taxAssessments].sort((a, b) => b.year - a.year).map(t => (
                <span key={t.id} style={{ fontSize: '11.5px', color: t.status === 'tax_cleared' ? 'var(--ok)' : 'var(--accent)', fontWeight: 700 }}>
                  {t.status === 'tax_cleared' ? '✓' : '⟳'} سنة {t.year} {t.status === 'tax_cleared' ? '(براءة ذمة)' : '(قيد الإجراء)'}
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: 700, marginBottom: '6px' }}>الحسابات الختامية</div>
          {!isDepositReleased && company.status !== 'established' && !company.cert_date ? (
            <span style={{ fontSize: '11.5px', color: 'var(--text-3)' }}>غير متاح (قيد التأسيس)</span>
          ) : financialStatements.length === 0 ? (
            <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>لا توجد سنوات مسجلة بعد</span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {[...financialStatements].sort((a, b) => a.year - b.year).map(fs => {
                const hasTax = Boolean(fs.date_submitted_tax || fs.tax_submitted)
                const hasReg = Boolean(fs.date_submitted_registrar || fs.registrar_submitted || fs.date_submitted)
                const isFull = hasTax && hasReg
                return (
                  <span key={fs.id} style={{ fontSize: '12px', color: isFull ? 'var(--ok)' : hasTax || hasReg ? 'var(--warn)' : 'var(--text-3)' }}>
                    <Mi n={isFull ? 'check_circle' : hasTax || hasReg ? 'warning' : 'hourglass_top'} />{fs.year} {isFull ? 'مكتملة (الضرائب والمسجل)' : hasTax ? 'مسلّمة للضرائب فقط' : hasReg ? 'مسلّمة للمسجل فقط' : 'قيد الانتظار'}
                  </span>
                )
              })}
            </div>
          )}
        </div>

        <div>
          <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: 700, marginBottom: '6px' }}>آخر الأحداث</div>
          {numberedTimelineEvents.length === 0 ? (
            <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>لا يوجد نشاط مسجل بعد</span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {[...numberedTimelineEvents].reverse().slice(0, 3).map(ev => (
                <span key={ev.id} style={{ fontSize: '11.5px', color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {ev.title}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 1: Basic Information & Accounting Breakdown */}
      {(activeTab === 'all' || activeTab === 'basic') && (
        <BasicInfoForm
          handleSaveBasicInfo={handleSaveBasicInfo}
          name={name}
          canEdit={canEdit}
          setName={setName}
          kind={kind}
          setKind={setKind}
          capital={capital}
          setCapital={setCapital}
          activity={activity}
          setActivity={setActivity}
          phone={phone}
          setPhone={setPhone}
          certNo={certNo}
          setCertNo={setCertNo}
          certDate={certDate}
          setCertDate={setCertDate}
          accountantFee={accountantFee}
          setAccountantFee={setAccountantFee}
          registrationFee={registrationFee}
          setRegistrationFee={setRegistrationFee}
          govFee={govFee}
          setGovFee={setGovFee}
          otherExpenses={otherExpenses}
          setOtherExpenses={setOtherExpenses}
          address={address}
          setAddress={setAddress}
          loading={loading}
        />
      )}

      {/* SECTION 2: Shareholders */}
      {(activeTab === 'all' || activeTab === 'shareholders') && (
        <ShareholdersSection company={company} />
      )}

      {/* SECTION 3: Authorized Manager */}
      {(activeTab === 'all' || activeTab === 'manager') && (
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--accent)', fontWeight: 800 }}>3. المدير المفوض (سجل company_managers المستقل)</h3>
            <span style={{ fontSize: '11.5px', color: 'var(--text-3)' }}>بعد التأسيس وإطلاق الوديعة: يُعرض المدير المفوض</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div style={{ padding: '14px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--text-3)' }}>المدير المفوض الحالي (النشط)</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text)', marginTop: '4px' }}>{activeManagerName}</div>
              <div style={{ fontSize: '11px', color: 'var(--ok)', marginTop: '4px' }}>✓ مسجل ومصادق عليه في جدول company_managers</div>
            </div>

            {activeManagerObj && (
              <>
                <div style={{ padding: '14px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)' }}>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-3)' }}>رقم الهوية / المستمسك</div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginTop: '4px' }}>{activeManagerObj.id_number || '—'}</div>
                </div>
                <div style={{ padding: '14px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)' }}>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-3)' }}>رقم هاتف المدير</div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginTop: '4px' }}>{activeManagerObj.phone || '—'}</div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: Deposit Release */}
      {(activeTab === 'all' || activeTab === 'deposit') && !company.external && <CompanyClearance companyId={company.id} />}

      {(activeTab === 'all' || activeTab === 'deposit') && (
        <DepositSection
          deposit={deposit}
          canCreateDeposit={canCreateDeposit}
          handleReleaseDeposit={handleReleaseDeposit}
          isDepositReleased={isDepositReleased}
          company={company}
          canReleaseDeposit={canReleaseDeposit}
          loading={loading}
          handleBarcodeUpload={handleBarcodeUpload}
          handleToggleDepositStage={handleToggleDepositStage}
        />
      )}

      {/* SECTION 5: Data-Driven Government IDs Section */}
      {(activeTab === 'all' || activeTab === 'ids') && (
        <IdsSection
          canManageIDs={canManageIDs}
          openIDModal={openIDModal}
          ids={ids}
          activeManagerName={activeManagerName}
          canRenewIDs={canRenewIDs}
        />
      )}

      {/* SECTION 6: Tax Assessment - التحاسب الضريبي */}
      {(activeTab === 'all' || activeTab === 'tax') && (
        <TaxSection taxAssessments={taxAssessments} />
      )}

      {/* SECTION 7: Financial Statements Section */}
      {(activeTab === 'all' || activeTab === 'fs') && (
        <FinancialsSection
          isFsEnabled={isFsEnabled}
          isDepositReleased={isDepositReleased}
          company={company}
          canEdit={canEdit}
          loading={loading}
          handleAssignOfficeFS={handleAssignOfficeFS}
          financialStatements={financialStatements}
        />
      )}

      {/* SECTION 7: Trademarks */}
      {(activeTab === 'all' || activeTab === 'trademarks') && (
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--accent)', fontWeight: 800 }}>7. العلامات التجارية المسجلة ({trademarks.length})</h3>
            {canEdit && (
              <button type="button" onClick={() => setIsTrademarkFormOpen(v => !v)} className="btn btn-primary" style={{ padding: '4px 12px', fontSize: '12px' }}>
                تسجيل علامة تجارية
              </button>
            )}
          </div>

          {isTrademarkFormOpen && (
            <form onSubmit={handleAddTrademark} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', alignItems: 'end', background: 'var(--surface-2)', padding: '12px', borderRadius: 'var(--r-md)', border: '1px solid var(--line-soft)' }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '11.5px' }}>اسم العلامة التجارية *</label>
                <input type="text" className="input" value={tmName} onChange={e => setTmName(e.target.value)} required />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '11.5px' }}>رقم التسجيل</label>
                <input type="text" className="input num" value={tmRegNo} onChange={e => setTmRegNo(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-go" disabled={loading}>{loading ? 'جاري الحفظ...' : 'حفظ'}</button>
            </form>
          )}

          {!trademarks.length ? (
            <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-3)', fontSize: '13px' }}>
              لا توجد علامات تجارية مسجلة رسمياً باسم الشركة حالياً.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
              {trademarks.map(tm => (
                <div key={tm.id} style={{ padding: '12px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>{tm.name}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>رقم التسجيل: {tm.registration_no || '—'}</div>
                  <span className={`tag ${tm.status === 'registered' ? 'tag-ok' : tm.status === 'rejected' ? 'tag-bad' : tm.status === 'expired' ? 'tag-gray' : 'tag-warn'}`} style={{ fontSize: '10px', alignSelf: 'flex-start' }}>
                    {tm.status === 'registered' ? 'مسجّلة' : tm.status === 'rejected' ? 'مرفوضة' : tm.status === 'expired' ? 'منتهية' : 'قيد التسجيل'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 8: Documents */}
      {(activeTab === 'all' || activeTab === 'docs') && (
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--accent)', fontWeight: 800 }}>8. المستندات والوثائق والأرشيف ({documents.length})</h3>
            {canEdit && (
              <button type="button" onClick={() => setIsUploadModalOpen(true)} className="btn btn-primary" style={{ padding: '4px 12px', fontSize: '12px' }}>
                رفع مستند جديد
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
            {documents.map(doc => (
              <div key={doc.id} style={{ padding: '10px 12px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}><Mi n="description" />{doc.name}</div>
                <div style={{ fontSize: '11px', color: 'var(--accent)' }}>الفئة: {doc.category}</div>
                <div style={{ fontSize: '10.5px', color: 'var(--text-3)' }}>تاريخ الرفع: {formatDate(doc.created_at)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 9: Notes */}
      {(activeTab === 'all' || activeTab === 'notes') && (
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--accent)', fontWeight: 800 }}>9. الملاحظات ونواقص المستندات</h3>
          </div>
          {company.lacks ? (
            <div style={{ padding: '12px 14px', background: 'var(--warn-soft)', border: '1px solid var(--warn)', borderRadius: 'var(--r-md)', color: 'var(--warn)', fontSize: '13px', fontWeight: 600 }}>
              <Mi n="warning" />نواقص مستندات الشركة: {company.lacks}
            </div>
          ) : (
            <div style={{ padding: '14px', color: 'var(--text-3)', textAlign: 'center', fontSize: '13px' }}>
              لا توجد ملاحظات أو نواقص مستندات مسجلة على هذه الشركة.
            </div>
          )}
        </div>
      )}

      {/* SECTION 10: Timeline */}
      {(activeTab === 'all' || activeTab === 'timeline') && (
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--accent)', fontWeight: 800 }}>10. السجل الزمني والفعاليات المرقمة ({numberedTimelineEvents.length})</h3>
            <span style={{ fontSize: '11.5px', color: 'var(--text-3)' }}>أحداث ومحطات الشركة المتعاقبة</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {numberedTimelineEvents.map(ev => (
              <div key={ev.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', background: 'var(--surface-2)', border: '1px solid var(--line-soft)', borderRadius: 'var(--r-md)' }}>
                <span style={{ width: '26px', height: '26px', borderRadius: '50%', background: 'var(--accent-fill)', color: 'var(--on-fill)', fontSize: '12px', fontWeight: 800, display: 'grid', placeItems: 'center' }}>
                  {ev.num}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>{ev.title}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-3)', marginTop: '2px' }}>تاريخ الحدث: {ev.date}</div>
                </div>
                <span className="tag tag-gray" style={{ fontSize: '10.5px' }}>{ev.tag}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals Integration */}
      {isFSModalOpen && (
        <AddFinancialStatementModal
          isOpen={isFSModalOpen}
          onClose={() => {
            setIsFSModalOpen(false)
            router.refresh()
          }}
          companies={[company]}
          initialCompanyId={company.id}
        />
      )}

      {isIDModalOpen && (
        <AddIDModal
          isOpen={isIDModalOpen}
          onClose={() => {
            setIsIDModalOpen(false)
            setEditingIDRecord(null)
            router.refresh()
          }}
          companies={[company]}
          initialCompany={company}
          initialIdType={idModalType}
          record={editingIDRecord}
        />
      )}

      {isReminderModalOpen && (
        <ReminderModal
          isOpen={isReminderModalOpen}
          onClose={() => {
            setIsReminderModalOpen(false)
            router.refresh()
          }}
          companies={[company]}
          initialCompanyId={company.id}
        />
      )}

      {/* Document Upload Modal */}
      {isUploadModalOpen && (
        <Portal>
        <div id="modal-root" className="on">
          <div className="modal-veil" onClick={() => setIsUploadModalOpen(false)} role="presentation" aria-hidden="true" />
          <div className="modal" style={{ '--modal-max-w': 'var(--modal-sm, 480px)' } as React.CSSProperties}>
            <div className="modal-head">
              <h3>رفع مستند جديد للشركة</h3>
              <button type="button" onClick={() => setIsUploadModalOpen(false)} className="icon-btn" aria-label="إغلاق">
                <Icon name="x" />
              </button>
            </div>
            <form onSubmit={handleUploadDoc} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="field">
                <label>اسم المستند *</label>
                <input type="text" className="input" value={docName} onChange={e => setDocName(e.target.value)} required placeholder="مثال: عقد تأسيس موثق..." />
              </div>
              <div className="field">
                <label>فئة المستند *</label>
                <select className="input" value={docCategory} onChange={e => setDocCategory(e.target.value)}>
                  <option value="Formation">تأسيس</option>
                  <option value="Tax">ضرائب</option>
                  <option value="Chamber">غرفة تجارة</option>
                  <option value="Planning">تخطيط</option>
                  <option value="Importer">مستورد</option>
                  <option value="Financial Statements">حسابات ختامية</option>
                  <option value="Contracts">عقود</option>
                </select>
              </div>
              <div className="modal-foot">
                <button type="submit" className="btn btn-primary" disabled={loading}>رفع المستند</button>
                <button type="button" onClick={() => setIsUploadModalOpen(false)} className="btn btn-ghost">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}
    </div>
  )
}
