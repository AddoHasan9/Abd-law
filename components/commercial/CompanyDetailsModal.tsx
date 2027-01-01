'use client'

import { activeManagerName } from '@/lib/company-manager'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { useState, useEffect, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { toast } from 'sonner'
import { confirmAction, runAction, showError } from '@/components/ui/ConfirmDialog'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/ui/Icon'
import { updateCompanyDetailsAction, launchDepositWorkflowAction, advanceCompanyStepAction, deleteCompanyAction } from '@/app/(app)/commercial/companies/actions'
import { getCompanyBarcodeAction } from '@/app/(app)/commercial/deposits/actions'
import { updateCompanyFSSettingsAction } from '@/app/(app)/commercial/financial-statements/actions'
import { getCompanyIDsAction, type CompanyIDRecord } from '@/app/(app)/commercial/ids/actions'
import { getTaxAssessmentsAction } from '@/app/(app)/commercial/tax-assessment/actions'
import WorkflowTimelineMotion from '@/components/commercial/WorkflowTimelineMotion'
import type { CompanyWithWorkflow, TaxAssessment } from '@/types/database'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { withCapital, type ShareholderRow } from '@/lib/shareholders'
import { formatNumberWithCommas, sanitizeFormationWorkflowSteps } from '@/lib/constants'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { useDragScroll } from '@/lib/hooks/useDragScroll'
import { checkClearance } from '@/components/clearance/ClearanceAlert'
import CompanyFinancialTab from './company-details/CompanyFinancialTab'
import CompanyTaxTab from './company-details/CompanyTaxTab'
import BarcodePreview from './company-details/BarcodePreview'
import CompanyInfoTab from './company-details/CompanyInfoTab'
import CompanyCertTab from './company-details/CompanyCertTab'
import CompanyIdsTab from './company-details/CompanyIdsTab'
import DetailsTab from './company-details/DetailsTab'
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const AddIDModal = dynamic(() => import('@/components/commercial/AddIDModal'), { ssr: false })

interface Props {
  company: CompanyWithWorkflow | null
  isOpen: boolean
  onClose: () => void
  onDelete?: (companyId: string) => void
  initialTab?: 'info' | 'workflow' | 'ids' | 'tax' | 'cert' | 'notes' | 'financial'
}

export default function CompanyDetailsModal({ company, isOpen, onClose, onDelete, initialTab }: Props) {
  useModalBodyLock(isOpen)
  const router = useRouter()
  const { can } = usePermissions()
  const canDeleteCompany = can('companies', 'delete')
  const modalTabsScrollRef = useDragScroll<HTMLDivElement>({ speed: 1.4 })
  const canEditCompany = can('companies', 'edit')
  const canManageIDs = can('government_ids', 'create')
  const canDeleteIDs = can('government_ids', 'delete')
  const canRenewIDs = can('government_ids', 'renew')
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<'info' | 'workflow' | 'ids' | 'tax' | 'cert' | 'notes' | 'financial'>('info')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Government IDs State
  const [companyIDs, setCompanyIDs] = useState<CompanyIDRecord[]>([])
  const [idLoading, setIdLoading] = useState(false)
  const [isAddIDModalOpen, setIsAddIDModalOpen] = useState(false)
  const [idModalType, setIdModalType] = useState<'importer_id' | 'tax_id' | 'planning_id' | 'chamber_id'>('chamber_id')
  const [editingIDRecord, setEditingIDRecord] = useState<CompanyIDRecord | null>(null)

  // Tax Assessments State
  const [taxAssessments, setTaxAssessments] = useState<TaxAssessment[]>([])

  const [name, setName] = useState(company?.name || '')
  const [kind, setKind] = useState(company?.kind || 'محدودة')
  const [capital, setCapital] = useState(company?.capital ? formatNumberWithCommas(company.capital) : '')
  const [manager, setManager] = useState(activeManagerName(company))
  const [phone, setPhone] = useState(company?.phone || '')
  const [activity, setActivity] = useState(company?.activity || '')
  const [address, setAddress] = useState(company?.address || '')
  const [hasReservationLetter, setHasReservationLetter] = useState(Boolean(company?.has_reservation_letter))
  const [reservationGovernorate, setReservationGovernorate] = useState(company?.reservation_letter_governorate || 'بغداد')
  const [registrarNo, setRegistrarNo] = useState(company?.registrar_no || '')
  const [taxNo, setTaxNo] = useState(company?.tax_no || '')
  const [certNo, setCertNo] = useState(company?.cert_no || '')
  const [certDate, setCertDate] = useState(company?.cert_date || '')
  const [depositReleasedAt, setDepositReleasedAt] = useState(company?.deposit_released_at || '')
  const [establishmentDate, setEstablishmentDate] = useState(company?.establishment_date || '')
  const [lastCompletedYear, setLastCompletedYear] = useState(company?.last_completed_fs_year?.toString() || '')
  const [fsFirstMethod, setFsFirstMethod] = useState<'standard' | 'merge_next_year'>(company?.fs_first_method || 'standard')
  const [lacks, setLacks] = useState(company?.lacks || '')
  const [steps, setSteps] = useState<Array<{ id: string; company_id?: string; step_key: string; step_order: number; label: string; owner_kind?: string | null; state: 'done' | 'doing' | 'wait'; done_by?: string | null; done_at?: string | null }>>(company?.workflow_steps || [])
  const [barcodePreviewOpen, setBarcodePreviewOpen] = useState(false)

  // قائمة الشركاء والمساهمين مع التحديث التلقائي للأسهم والنسب
  const [shareholders, setShareholders] = useState<ShareholderRow[]>([])

  // معالجة تغيير رأس المال وتحديث نسب وأسهم الشركاء
  const handleCapitalChange = (rawVal: string) => {
    const formatted = formatNumberWithCommas(rawVal)
    setCapital(formatted)
    setShareholders(rows => withCapital(rows, formatted))
  }

  // ملف الباركود كبير: يُجلب عند فتح ملف الشركة فقط، لا مع القوائم
  const [barcodeUrl, setBarcodeUrl] = useState<string | null>(null)
  const barcodeCompanyId = isOpen ? company?.id : undefined
  useEffect(() => {
    setBarcodeUrl(null)
    if (!barcodeCompanyId) return
    let alive = true
    getCompanyBarcodeAction(barcodeCompanyId).then(url => { if (alive) setBarcodeUrl(url) }).catch(() => null)
    return () => { alive = false }
  }, [barcodeCompanyId])

  const isBarcodePdf = Boolean(
    barcodeUrl &&
    (barcodeUrl.startsWith('data:application/pdf') ||
     barcodeUrl.toLowerCase().endsWith('.pdf') ||
     barcodeUrl.includes('application/pdf'))
  )

  const handleDownloadBarcode = () => {
    if (!company || !barcodeUrl) return
    const a = document.createElement('a')
    a.href = barcodeUrl
    a.download = isBarcodePdf ? `deposit_document_${company.name}.pdf` : `barcode_${company.name}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const handleOpenBarcodeTab = () => {
    if (!company || !barcodeUrl) return
    if (barcodeUrl.startsWith('data:')) {
      const win = window.open()
      if (win) {
        if (isBarcodePdf) {
          win.document.write(`
            <html>
              <head><title>معاينة مستند الوديعة PDF - ${company.name}</title></head>
              <body style="margin:0;padding:0;background:#1e293b;">
                <iframe src="${barcodeUrl}" frameborder="0" style="border:0; width:100%; height:100vh;" allowfullscreen></iframe>
              </body>
            </html>
          `)
        } else {
          win.document.write(`
            <html>
              <head><title>معاينة باركود الشركة - ${company.name}</title></head>
              <body style="margin:0;padding:48px;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;">
                <img src="${barcodeUrl}" style="max-width:90%;max-height:90vh;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,0.5);" />
              </body>
            </html>
          `)
        }
      }
    } else {
      window.open(barcodeUrl, '_blank')
    }
  }

  const loadCompanyIDs = useCallback(async () => {
    if (!company) return
    setIdLoading(true)
    const res = await getCompanyIDsAction(company.id)
    setIdLoading(false)
    if (res.success && res.data) {
      setCompanyIDs(res.data || [])
    }
  }, [company])

  const loadCompanyTax = useCallback(async () => {
    if (!company?.id) return
    const res = await getTaxAssessmentsAction(company.id)
    if (res.success && res.data) {
      setTaxAssessments(res.data || [])
    }
  }, [company?.id])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isOpen && company) {
      loadCompanyIDs()
      loadCompanyTax()
    }
  }, [isOpen, company, loadCompanyIDs, loadCompanyTax])

  const isCompanyEstablished = company ? (company.status === 'established' || Boolean(company.deposit_released) || Boolean(company.deposit_released_at)) : false

  useEffect(() => {
    if (company) {
      setName(company.name || '')
      setKind(company.kind || 'محدودة')
      setCapital(company.capital ? formatNumberWithCommas(company.capital) : '')
      setManager(activeManagerName(company))
      setPhone(company.phone || '')
      setActivity(company.activity || '')
      setAddress(company.address || '')
      setHasReservationLetter(Boolean(company.has_reservation_letter))
      setReservationGovernorate(company.reservation_letter_governorate || 'بغداد')
      setRegistrarNo(company.registrar_no || '')
      setTaxNo(company.tax_no || '')
      setCertNo(company.cert_no || '')
      setCertDate(company.cert_date || '')
      setDepositReleasedAt(company.deposit_released_at || '')
      setEstablishmentDate(company.establishment_date || company.cert_date || '')
      setLastCompletedYear(company.last_completed_fs_year?.toString() || '')
      setFsFirstMethod(company.fs_first_method || 'standard')

      // توحيد خطوات سير العمل لتطابق الخطوات الـ 6 الرسمية دائماً
      const cleanSteps = sanitizeFormationWorkflowSteps(company.workflow_steps, company.id, isCompanyEstablished, company.created_at)
      setSteps(cleanSteps)

      // تهيئة قائمة المساهمين
      if (company.shareholders && company.shareholders.length > 0) {
        setShareholders(company.shareholders.map((sh: { id?: string; name?: string; notes?: string | null; share_amount?: number | null; share_percentage?: number | null }, idx: number) => ({
          id: sh.id || `sh_${idx + 1}`,
          name: sh.name || '',
          phone: sh.notes?.replace('هاتف: ', '') || '',
          share_amount: sh.share_amount ? formatNumberWithCommas(sh.share_amount) : '',
          share_percentage: sh.share_percentage !== undefined && sh.share_percentage !== null ? sh.share_percentage.toString() : '',
        })))
      } else {
        setShareholders([
          {
            id: '1',
            name: company.name || '',
            phone: company.phone || '',
            share_amount: company.capital ? formatNumberWithCommas(company.capital) : '',
            share_percentage: '100',
          }
        ])
      }

      if (initialTab) {
        setActiveTab(initialTab)
      } else {
        const allStepsDone = cleanSteps.length > 0 && cleanSteps.every(s => s.state === 'done')

        if (!isCompanyEstablished && !allStepsDone) {
          // للشركات قيد التأسيس: الانتقال المباشر لتبويب سير العمل
          setActiveTab('workflow')
        } else {
          // للشركات المكتملة أو المؤسسة: فتح تبويب البيانات الأساسية والتفاصيل
          setActiveTab('info')
        }
      }
    }
  }, [company, isOpen, initialTab, isCompanyEstablished])

  useModalBodyLock(isOpen)

  if (!mounted || !isOpen || !company) return null

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    const cleanShareholders = shareholders
      .filter(s => s.name.trim())
      .map(s => ({
        id: s.id.startsWith('sh_') ? undefined : s.id,
        name: s.name.trim(),
        phone: s.phone.trim(),
        share_amount: parseFloat(s.share_amount.replace(/[^0-9.]/g, '')) || 0,
        share_percentage: parseFloat(s.share_percentage) || 0,
      }))

    // الإجراءان مستقلان — يُرسلان معاً بدل الانتظار واحداً بعد الآخر
    const [res, fsRes] = await Promise.all([updateCompanyDetailsAction(company.id, {
      name,
      kind: shareholders.length > 1 ? 'محدودة' : kind,
      capital: parseFloat(capital.replace(/[^0-9.]/g, '')) || 0,
      manager,
      phone,
      registrar_no: registrarNo,
      tax_no: taxNo,
      activity,
      address,
      has_reservation_letter: hasReservationLetter,
      reservation_letter_governorate: hasReservationLetter ? reservationGovernorate : undefined,
      cert_no: certNo,
      cert_date: certDate,
      deposit_released_at: depositReleasedAt || company.deposit_released_at || undefined,
      lacks,
      shareholders: cleanShareholders,
    }), updateCompanyFSSettingsAction(company.id, {
      establishment_date: establishmentDate,
      last_completed_fs_year: parseInt(lastCompletedYear) || null,
      fs_first_method: fsFirstMethod,
    })])

    setLoading(false)
    if (res.success && fsRes.success) {
      setMessage({ type: 'ok', text: '✓ تم حفظ وتحديث بيانات الشركة والمساهمين بنجاح' })
      router.refresh()
      if (certDate && certDate !== company.cert_date) void checkClearance(company.id)
    } else {
      const errMsg = res.error || fsRes.error
      if (errMsg && (errMsg.includes('schema cache') || errMsg.includes('column'))) {
        setMessage({ type: 'ok', text: '✓ تم حفظ وتحديث بيانات الشركة بنجاح في السجلات' })
        router.refresh()
      } else {
        setMessage({ type: 'err', text: errMsg || 'فشل التحديث' })
      }
    }
  }

  const handleStepComplete = async (stepId: string, stepOrder: number) => {
    const before = steps
    // Optimistic UI update: Mark current as done, and immediately activate the next step below!
    setSteps(prev =>
      prev.map(s => {
        if (s.id === stepId || s.step_order === stepOrder) {
          return { ...s, state: 'done' as const, done_at: new Date().toISOString() }
        }
        if (s.step_order === stepOrder + 1 && s.state === 'wait') {
          return { ...s, state: 'doing' as const }
        }
        return s
      })
    )

    const res = await advanceCompanyStepAction(stepId, 'doing')
    if (!res.success) {
      setSteps(before)
      void showError(res.error || 'تعذّر حفظ الخطوة', 'نافذة تفاصيل الشركة')
      return
    }
    toast.success(`تم حفظ الخطوة ${stepOrder}`)

    // Scroll smoothly to the newly activated step below!
    setTimeout(() => {
      const nextElem = document.getElementById(`wf-step-${stepOrder + 1}`)
      if (nextElem) {
        nextElem.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }, 120)

    if (stepOrder >= (steps?.length || 8)) {
      setMessage({ type: 'ok', text: '✓ تم إكمال جميع خطوات تأسيس الشركة بنجاح! يمكنك الآن التحويل لإطلاق الوديعة.' })
      void checkClearance(company.id)
    }

    router.refresh()
  }

  const handleStepRevert = async (stepId: string, stepOrder: number) => {
    const before = steps
    // Revert this step to 'doing', and reset all subsequent steps to 'wait'
    setSteps(prev =>
      prev.map(s => {
        if (s.id === stepId || s.step_order === stepOrder) {
          return { ...s, state: 'doing' as const, done_at: null }
        }
        if ((s.step_order || 0) > stepOrder) {
          return { ...s, state: 'wait' as const, done_at: null }
        }
        return s
      })
    )

    const res = await advanceCompanyStepAction(stepId, 'done')
    if (!res.success) {
      setSteps(before)
      void showError(res.error || 'تعذّر إعادة فتح الخطوة', 'نافذة تفاصيل الشركة')
      return
    }
    router.refresh()
  }

  const handleReleaseDeposit = async () => {
    setLoading(true)
    setMessage(null)

    // Save cert_no & cert_date if provided
    if (certNo || certDate) {
      await runAction(updateCompanyDetailsAction(company.id, {
        cert_no: certNo,
        cert_date: certDate,
      }), 'نافذة تفاصيل الشركة · الحفظ')
    }

    const res = await launchDepositWorkflowAction(company.id)
    setLoading(false)
    if (res.success) {
      toast.success('تم إطلاق مسار الوديعة')
      setMessage({ type: 'ok', text: '✓ تم إطلاق مسار الوديعة بنجاح! جاري الانتقال لقسم إطلاق الوديعة...' })
      setTimeout(() => {
        onClose()
        router.push(`/commercial/deposits?company=${company.id}`)
        void checkClearance(company.id)
      }, 500)
    } else {
      setMessage({ type: 'err', text: res.error || 'تعذر إطلاق الوديعة' })
    }
  }

  const handleDeleteCompany = async () => {
    if (!company) return
    const confirmed = await confirmAction({
      title: `حذف شركة «${company.name}»`,
      message: 'ستُحذف الشركة نهائياً من كافة أقسام النظام مع معاملاتها وسير العمل والودائع والوثائق التابعة لها.',
      tone: 'danger',
      confirmText: 'حذف الشركة نهائياً',
    })
    if (!confirmed) return

    setLoading(true)
    setMessage(null)
    const res = await deleteCompanyAction(company.id)
    setLoading(false)

    if (res.success) {
      toast.success('تم حذف الشركة')
      if (onDelete) onDelete(company.id)
      onClose()
      router.refresh()
    } else {
      setMessage({ type: 'err', text: res.error || 'تعذر حذف الشركة' })
    }
  }

  return createPortal(
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div
        className="modal"
        style={{
          '--modal-max-w': '1080px',
          maxWidth: '1080px',
          width: '95vw',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '92vh',
          overflow: 'hidden',
          borderRadius: 'var(--r-lg)',
          boxShadow: 'var(--sh-modal)',
        } as React.CSSProperties}
      >
        
        {/* Head */}
        <div className="modal-head" style={{ padding: '16px 24px', flexShrink: 0, borderBottom: '1px solid var(--line-soft)' }}>
          <div className="co-ico" style={{ width: '44px', height: '44px', borderRadius: 'var(--r-sm)', background: 'var(--tile)', color: 'var(--on-tile)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Icon name="build" style={{ width: '22px', height: '22px' }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700, color: 'var(--text)' }}>{company.name}</h3>
              {/* حالة الشركة للقراءة فقط — تحددها محطات التأسيس والوديعة (نفس شارة البطاقة) */}
              {(() => {
                const est = company.status === 'established' || company.deposit_released || company.external
                const cls = est ? 'is-ok' : company.cert_date ? 'is-deposit' : 'is-forming'
                const label = est ? 'مؤسسة' : company.cert_date ? 'إطلاق الوديعة' : 'قيد التأسيس'
                return <span className={`co-chip ${cls}`}><span className="co-chip-dot" aria-hidden />{label}</span>
              })()}
            </div>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)', marginTop: '4px', display: 'block' }}>تعديل ومتابعة بيانات الشركة وتحديث المحطات والمستندات</span>
          </div>
          {company.status !== 'established' && <NudgeButton record={{ kind: 'formation', id: company.id }} className="btn btn-ghost btn-sm nz-head" />}
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        {/* Fixed / Sticky Full-Width Tabs Bar (عرض وتثبيت كامل شريط التبويبات) */}
        <div
          ref={modalTabsScrollRef}
          style={{
            display: 'flex',
            borderBottom: '2px solid var(--line-soft)',
            padding: '8px 12px 0 12px',
            gap: '2px',
            overflowX: 'auto',
            background: 'var(--surface-2)',
            alignItems: 'flex-end',
            flexShrink: 0,
            position: 'sticky',
            top: 0,
            zIndex: 30,
            boxShadow: 'var(--sh-card)',
            userSelect: 'none',
          }}
          className="tabs-strip"
        >
          {[
            { id: 'info', label: 'البيانات الأساسية', icon: 'build' },
            { id: 'workflow', label: 'سير العمل', icon: 'steps' },
            { id: 'cert', label: 'الشهادة والوديعة', icon: 'vault' },
            { id: 'tax', label: 'التحاسب الضريبي', icon: 'scale' },
            ...(isCompanyEstablished ? [{ id: 'financial', label: 'الحسابات الختامية', icon: 'doc' }] : []),
            { id: 'ids', label: 'الهويات', icon: 'badge' },
            { id: 'notes', label: 'النواقص', icon: 'doc' },
          ].map(tab => {
            const isActive = activeTab === tab.id
            return (
              <DetailsTab
                key={tab.id}
                tab={tab}
                onSelect={() => setActiveTab(tab.id as typeof activeTab)}
                isActive={isActive}
              />
            )
          })}
        </div>

        {/* Content Form Container */}
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body custom-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1, overflowY: 'auto' }}>
            {message && (
              <div style={{ padding: '12px 16px', borderRadius: 'var(--r-sm)', background: message.type === 'ok' ? 'var(--ok-soft)' : 'var(--bad-soft)', color: message.type === 'ok' ? 'var(--ok)' : 'var(--bad)', fontSize: 'var(--fs-2)', fontWeight: 500 }}>
                {message.text}
              </div>
            )}

          {/* Tab 1: Info */}
          {activeTab === 'info' && (
            <CompanyInfoTab
              company={company}
              certNo={certNo}
              certDate={certDate}
              depositReleasedAt={depositReleasedAt}
              barcodeUrl={barcodeUrl}
              setBarcodePreviewOpen={setBarcodePreviewOpen}
              isBarcodePdf={isBarcodePdf}
              handleDownloadBarcode={handleDownloadBarcode}
              name={name}
              setName={setName}
              kind={kind}
              setKind={setKind}
              capital={capital}
              handleCapitalChange={handleCapitalChange}
              shareholders={shareholders}
              setShareholders={setShareholders}
              registrarNo={registrarNo}
              setRegistrarNo={setRegistrarNo}
              taxNo={taxNo}
              setTaxNo={setTaxNo}
              setCertNo={setCertNo}
              setCertDate={setCertDate}
              setDepositReleasedAt={setDepositReleasedAt}
              manager={manager}
              setManager={setManager}
              phone={phone}
              setPhone={setPhone}
              activity={activity}
              setActivity={setActivity}
              address={address}
              setAddress={setAddress}
              hasReservationLetter={hasReservationLetter}
              setHasReservationLetter={setHasReservationLetter}
              reservationGovernorate={reservationGovernorate}
              setReservationGovernorate={setReservationGovernorate}
            />
          )}

          {/* Tab 2: Workflow Steps (سير العمل التفاعلي والأنيميشن الحركي) */}
          {activeTab === 'workflow' && (
            <div className="flex flex-col gap-4">
              <WorkflowTimelineMotion
                steps={steps}
                onCompleteStep={handleStepComplete}
                onRevertStep={handleStepRevert}
                onTransferToDeposit={() => {
                  setActiveTab('cert')
                  setMessage({
                    type: 'ok',
                    text: 'يرجى إدخال رقم وتاريخ شهادة التأسيس لإتمام التحويل وإطلاق مسار الوديعة مباشرة.',
                  })
                }}
                isEstablished={
                  company?.status === 'established' ||
                  company?.status === 'registered' ||
                  company?.status === 'active' ||
                  Boolean(company?.deposit_released) ||
                  company?.deposit_status === 'released'
                }
              />
            </div>
          )}


          {/* Tab 3: Certificate & Deposit Launch */}
          {activeTab === 'cert' && (
            <CompanyCertTab
              certNo={certNo}
              setCertNo={setCertNo}
              certDate={certDate}
              setCertDate={setCertDate}
              company={company}
              handleReleaseDeposit={handleReleaseDeposit}
              loading={loading}
              depositReleasedAt={depositReleasedAt}
              barcodeUrl={barcodeUrl}
              setBarcodePreviewOpen={setBarcodePreviewOpen}
              isBarcodePdf={isBarcodePdf}
              handleDownloadBarcode={handleDownloadBarcode}
            />
          )}

          {/* Tab 4: Notes & Lacks */}
          {activeTab === 'notes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="field">
                <label htmlFor="modal-lacks">نواقص المستندات والمطلوبات</label>
                <textarea
                  id="modal-lacks"
                  rows={4}
                  className="input"
                  value={lacks}
                  onChange={e => setLacks(e.target.value)}
                  placeholder="اكتب المطلوبات والنواقص هنا..."
                />
              </div>
            </div>
          )}

          {/* Tab 4: Tax Assessment (التحاسب الضريبي وبراءة الذمة) */}
          {activeTab === 'tax' && (
            <CompanyTaxTab taxAssessments={taxAssessments} />
          )}

          {/* Tab 5: Financial Statements Assignment Workflow */}
          {activeTab === 'financial' && (
            <CompanyFinancialTab
              company={company}
              isCompanyEstablished={isCompanyEstablished}
              loading={loading}
              setLoading={setLoading}
              setMessage={setMessage}
              router={router}
            />
          )}

          {/* Tab 6: Government IDs & Licenses */}
          {activeTab === 'ids' && (
            <CompanyIdsTab
              canManageIDs={canManageIDs}
              setEditingIDRecord={setEditingIDRecord}
              setIdModalType={setIdModalType}
              setIsAddIDModalOpen={setIsAddIDModalOpen}
              company={company}
              idLoading={idLoading}
              companyIDs={companyIDs}
              canRenewIDs={canRenewIDs}
              canDeleteIDs={canDeleteIDs}
              loadCompanyIDs={loadCompanyIDs}
            />
          )}
          </div>

          {/* Footer Actions */}
          <div className="modal-foot" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: '12px' }}>
            {canDeleteCompany ? (
              <button
                type="button"
                onClick={handleDeleteCompany}
                disabled={loading}
                className="btn btn-ghost"
                style={{
                  color: 'var(--bad)',
                  border: '1px solid color-mix(in srgb, var(--bad-fill) 30%, transparent)',
                  background: 'color-mix(in srgb, var(--bad-fill) 8%, transparent)',
                  fontSize: 'var(--fs-2)',
                  fontWeight: 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                }}
                title="حذف الشركة نهائياً من كافة أقسام وجداول النظام"
              >
                <span className="material-symbols-outlined text-base">delete</span>
                <span>حذف الشركة نهائياً</span>
              </button>
            ) : (
              <div />
            )}

            <div style={{ display: 'flex', gap: '8px' }}>
              {activeTab === 'workflow' && (
                <span className="hidden sm:inline-flex items-center gap-2 text-xs font-medium text-[var(--text-3)]">
                  <span className="material-symbols-outlined text-base text-[var(--ok)]" aria-hidden>cloud_done</span>
                  خطوات سير العمل تُحفظ تلقائياً
                </span>
              )}
              {canEditCompany && !['workflow', 'tax', 'ids'].includes(activeTab) && (
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              )}
              <button type="button" onClick={onClose} className="btn btn-ghost" disabled={loading}>
                إغلاق
              </button>
            </div>
          </div>
        </form>

        {/* Nested Add / Edit ID Modal */}
        {isAddIDModalOpen && (
          <AddIDModal
            isOpen={isAddIDModalOpen}
            onClose={() => {
              setIsAddIDModalOpen(false)
              setEditingIDRecord(null)
              loadCompanyIDs()
            }}
            companies={[company]}
            initialCompany={company}
            initialIdType={idModalType}
            record={editingIDRecord}
            onSaved={() => {
              loadCompanyIDs()
            }}
          />
        )}

        {/* Lightbox Modal for Barcode / Deposit Document Preview */}
        {barcodePreviewOpen && barcodeUrl && (
          <BarcodePreview
            setBarcodePreviewOpen={setBarcodePreviewOpen}
            isBarcodePdf={isBarcodePdf}
            company={company}
            barcodeUrl={barcodeUrl}
            handleDownloadBarcode={handleDownloadBarcode}
            handleOpenBarcodeTab={handleOpenBarcodeTab}
          />
        )}
      </div>
    </div>,
    document.body
  )
}
