'use client'

import { baghdadDay } from '@/lib/date'
import { useRecordNotice } from '@/components/notices/useRecordNotice'
import { useState, useEffect, useRef } from 'react'
import { isEstablishedCompany } from '@/lib/company-status'
import { Mi } from '@/components/ui/Mi'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/ui/Icon'
import {
createFinancialStatementsBatchAction,
updateFinancialStatementAction
} from '@/app/(app)/commercial/financial-statements/actions'
import { getFSYearOptions } from '@/lib/financial-statements/calc'
import { createClient } from '@/lib/supabase/client'
import type { Company, FinancialStatement } from '@/types/database'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'

interface Props {
  isOpen: boolean
  onClose: () => void
  companies?: Company[]
  initialCompanyId?: string
  editingStatement?: FinancialStatement | null
}

interface DynamicYearRow {
  rowId: string
  year: number
  date_received: string
  tax_submitted: boolean
  date_submitted_tax: string
  registrar_submitted: boolean
  date_submitted_registrar: string
  notes: string
}

export default function AddFinancialStatementModal({
  isOpen,
  onClose,
  companies = [],
  initialCompanyId,
  editingStatement,
}: Props) {
  useModalBodyLock(isOpen)
  const router = useRouter()
  const notice = useRecordNotice()
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [loadedCompanies, setLoadedCompanies] = useState<Company[]>(companies)

  const currentYear = new Date().getFullYear()
  const yearOptions = getFSYearOptions()

  // Company Search Autocomplete State
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [companySearch, setCompanySearch] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  // Dynamic Rows State (for Create Mode)
  const [rows, setRows] = useState<DynamicYearRow[]>([])

  // Edit Mode State (for single statement editing)
  const [editYear, setEditYear] = useState<number>(currentYear - 1)
  const [editDateReceived, setEditDateReceived] = useState('')
  const [editTaxSubmitted, setEditTaxSubmitted] = useState(false)
  const [editDateSubmittedTax, setEditDateSubmittedTax] = useState('')
  const [editRegistrarSubmitted, setEditRegistrarSubmitted] = useState(false)
  const [editDateSubmittedRegistrar, setEditDateSubmittedRegistrar] = useState('')
  const [editNotes, setEditNotes] = useState('')

  const autocompleteRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Dynamic fetch of registered companies if list is empty
  useEffect(() => {
    if (companies && companies.length > 0) {
      setLoadedCompanies(companies)
      return
    }
    const fetchCompanies = async () => {
      try {
        const supabase = createClient()
        const { data } = await supabase.from('companies').select('*').order('name')
        if (data) setLoadedCompanies(data as Company[])
      } catch {
        setError('تعذّر تحميل قائمة الشركات لقاعدة البيانات')
      }
    }
    if (isOpen) {
      fetchCompanies()
    }
  }, [companies, isOpen])

  useModalBodyLock(isOpen, onClose)

  // Close company search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Reset or initialize state when modal opens
  useEffect(() => {
    if (!isOpen) return
    setError(null)
    setSuccessMsg(null)

    const list = loadedCompanies.length > 0 ? loadedCompanies : companies

    if (editingStatement) {
      const co = list.find(c => c.id === editingStatement.company_id) || null
      setSelectedCompany(co)
      setCompanySearch(co ? co.name : editingStatement.company_name || '')
      setEditYear(editingStatement.year || currentYear)
      setEditDateReceived(editingStatement.date_received || '')

      const hasTax = Boolean(editingStatement.date_submitted_tax || editingStatement.tax_submitted)
      setEditTaxSubmitted(hasTax)
      setEditDateSubmittedTax(editingStatement.date_submitted_tax || (hasTax ? editingStatement.date_submitted || '' : ''))

      const hasReg = Boolean(editingStatement.date_submitted_registrar || editingStatement.registrar_submitted || editingStatement.date_submitted)
      setEditRegistrarSubmitted(hasReg)
      setEditDateSubmittedRegistrar(editingStatement.date_submitted_registrar || editingStatement.date_submitted || '')

      setEditNotes(editingStatement.notes || '')
    } else {
      const initialCo = list.find(c => c.id === initialCompanyId) || (list.length > 0 ? list[0] : null)
      setSelectedCompany(initialCo)
      setCompanySearch(initialCo ? initialCo.name : '')

      // Default 1 row for creation (preceding fiscal year, e.g. 2025 in 2026)
      setRows([
        {
          rowId: Math.random().toString(),
          year: currentYear - 1,
          date_received: '',
          tax_submitted: false,
          date_submitted_tax: '',
          registrar_submitted: false,
          date_submitted_registrar: '',
          notes: '',
        },
      ])
    }
  }, [editingStatement, initialCompanyId, isOpen, companies, loadedCompanies, currentYear])

  if (!mounted || !isOpen) return null

  // إتاحة الشركات المؤسسة فقط، واستبعاد الشركات قيد التأسيس من قائمة اختيار الحسابات الختامية
  const availableCompanies = (loadedCompanies.length > 0 ? loadedCompanies : companies).filter(
    c => isEstablishedCompany(c)
  )

  // Filter companies based on search input
  const filteredCompanies = availableCompanies.filter(c =>
    c.name.toLowerCase().includes(companySearch.trim().toLowerCase())
  )

  // Add new dynamic year row
  const handleAddRow = () => {
    const usedYears = new Set(rows.map(r => r.year))
    let nextAvailableYear = currentYear - 1

    for (const y of yearOptions) {
      if (!usedYears.has(y)) {
        nextAvailableYear = y
        break
      }
    }

    setRows(prev => [
      ...prev,
      {
        rowId: Math.random().toString(),
        year: nextAvailableYear,
        date_received: '',
        tax_submitted: false,
        date_submitted_tax: '',
        registrar_submitted: false,
        date_submitted_registrar: '',
        notes: '',
      },
    ])
  }

  // Remove dynamic row
  const handleRemoveRow = (rowId: string) => {
    if (rows.length <= 1) return
    setRows(prev => prev.filter(r => r.rowId !== rowId))
  }

  // Update field in dynamic row
  const handleRowChange = (rowId: string, field: keyof DynamicYearRow, value: string | number | boolean) => {
    setRows(prev =>
      prev.map(r => {
        if (r.rowId !== rowId) return r
        const updated = { ...r, [field]: value }
        // Auto-set today date when enabling switch if date was empty
        if (field === 'tax_submitted' && value === true && !r.date_submitted_tax) {
          updated.date_submitted_tax = baghdadDay()
        }
        if (field === 'registrar_submitted' && value === true && !r.date_submitted_registrar) {
          updated.date_submitted_registrar = baghdadDay()
        }
        return updated
      })
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedInput = companySearch.trim()
    if (!trimmedInput && !selectedCompany) {
      setError('يرجى كتابة أو اختيار اسم الشركة')
      return
    }

    let targetCompanyId = selectedCompany?.id || ''
    let targetCompanyName = selectedCompany?.name || trimmedInput

    if (!targetCompanyId && trimmedInput) {
      const match = availableCompanies.find(
        c => c.name.trim().toLowerCase() === trimmedInput.toLowerCase() || c.id === trimmedInput
      )
      if (match) {
        targetCompanyId = match.id
        targetCompanyName = match.name
      } else {
        targetCompanyId = 'custom_' + trimmedInput.toLowerCase().replace(/\s+/g, '_')
        targetCompanyName = trimmedInput
      }
    }

    setLoading(true)
    setError(null)
    setSuccessMsg(null)

    if (editingStatement) {
      // Single edit mode
      const res = await updateFinancialStatementAction(editingStatement.id, {
        year: editYear,
        date_received: editDateReceived,
        date_submitted_tax: editTaxSubmitted ? (editDateSubmittedTax || baghdadDay()) : '',
        date_submitted_registrar: editRegistrarSubmitted ? (editDateSubmittedRegistrar || baghdadDay()) : '',
        date_submitted: editRegistrarSubmitted ? (editDateSubmittedRegistrar || baghdadDay()) : '',
        tax_submitted: editTaxSubmitted,
        registrar_submitted: editRegistrarSubmitted,
        notes: editNotes,
      })

      setLoading(false)
      if (res.success) {
        setSuccessMsg('تم حفظ وتعديل بيانات الحسابات الختامية بنجاح')
        notice.send({ kind: 'fs', id: editingStatement.company_id })
        setTimeout(() => {
          router.refresh()
          onClose()
        }, 600)
      } else {
        setError(res.error || 'حدث خطأ أثناء تعديل الحسابات الختامية')
      }
    } else {
      // Create batch mode (multiple rows)
      const selectedYears = rows.map(r => r.year)
      const uniqueYears = new Set(selectedYears)
      if (uniqueYears.size !== selectedYears.length) {
        setLoading(false)
        setError('لا يمكن تكرار نفس السنة المالية بنفس الاستمارة')
        return
      }

      const res = await createFinancialStatementsBatchAction({
        company_id: targetCompanyId,
        company_name: targetCompanyName,
        rows: rows.map(r => ({
          year: r.year,
          date_received: r.date_received,
          date_submitted_tax: r.tax_submitted ? (r.date_submitted_tax || baghdadDay()) : undefined,
          date_submitted_registrar: r.registrar_submitted ? (r.date_submitted_registrar || baghdadDay()) : undefined,
          date_submitted: r.registrar_submitted ? (r.date_submitted_registrar || baghdadDay()) : undefined,
          notes: r.notes,
        })),
      })

      setLoading(false)
      if (res.success) {
        notice.send({ kind: 'fs', id: targetCompanyId })
        setSuccessMsg(`تم حفظ الحسابات الختامية بنجاح لـ (${targetCompanyName})!`)
        setTimeout(() => {
          router.refresh()
          onClose()
        }, 600)
      } else {
        setError(res.error || 'حدث خطأ أثناء حفظ الحسابات الختامية')
      }
    }
  }

  const setTodayDate = (setter: (val: string) => void) => {
    setter(baghdadDay())
  }

  return createPortal(
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': 'var(--modal-lg, 840px)', display: 'flex', flexDirection: 'column', maxHeight: '90vh' } as React.CSSProperties}>
        {/* Head */}
        <div className="modal-head" style={{ flex: 'none' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--r-sm)',
              background: 'var(--tile)',
              color: 'var(--on-tile)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name="doc" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700 }}>{editingStatement ? 'تعديل الحسابات الختامية' : 'إضافة حسابات ختامية'}</h3>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
              {editingStatement ? `تعديل سجّل الميزانية لسنة ${editingStatement.year}` : 'تسجيل تسليم الميزانيات للضرائب (31/7) ومسجل الشركات (7/10)'}
            </span>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' }}>
            {error && (
              <div className="login-err" style={{ marginBottom: 0 }}>
                {error}
              </div>
            )}
            {notice.field}

            {successMsg && (
              <div style={{ padding: '12px 16px', background: 'var(--ok-soft)', border: '1px solid var(--ok)', borderRadius: 'var(--r-sm)', color: 'var(--ok)', fontSize: 'var(--fs-2)', fontWeight: 500 }}>
                ✓ {successMsg}
              </div>
            )}

            {/* Legal Deadlines Banner */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '12px',
              padding: '12px 16px',
              background: 'color-mix(in srgb, var(--accent-fill) 8%, transparent)',
              border: '1px solid color-mix(in srgb, var(--accent-fill) 25%, transparent)',
              borderRadius: 'var(--r-sm)',
              fontSize: 'var(--fs-1)',
              color: 'var(--text)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ color: 'var(--warn)', fontSize: 'var(--fs-4)' }}><Mi n="account_balance" /></span>
                <span>مهلة الضرائب القانونية: <strong>31 تموز (31/7)</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ color: 'var(--accent)', fontSize: 'var(--fs-4)' }}><Mi n="domain" /></span>
                <span>مهلة مسجل الشركات: <strong>7 تشرين الأول (7/10)</strong></span>
              </div>
            </div>

            {/* 1. Full-Width Searchable Company Selector at the Top */}
            <div className="field" style={{ position: 'relative', width: '100%' }} ref={autocompleteRef}>
              <label htmlFor="fs-company-search" style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)', marginBottom: '8px', display: 'block' }}>
                الشركة المعنية (مسجلة بالنظام أو خارجية) *
              </label>
              <div style={{ position: 'relative', width: '100%' }}>
                <input aria-label="ابحث عن شركة مسجلة أو اكتب اسم شركة خارجية"
                  id="fs-company-search"
                  type="text"
                  className="input"
                  value={companySearch}
                  onChange={e => {
                    setCompanySearch(e.target.value)
                    setSelectedCompany(null)
                    setIsDropdownOpen(true)
                  }}
                  onFocus={() => setIsDropdownOpen(true)}
                  placeholder="ابحث عن شركة مسجلة أو اكتب اسم شركة خارجية..."
                  disabled={Boolean(editingStatement || initialCompanyId)}
                  autoComplete="off"
                  style={{ width: '100%', height: '42px', fontSize: 'var(--fs-3)' }}
                  required
                />
                {selectedCompany && (
                  <span
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--ok)',
                      fontSize: 'var(--fs-1)',
                      fontWeight: 500,
                      background: 'var(--ok-soft)',
                      padding: '2px 8px',
                      borderRadius: 'var(--r-xs)',
                    }}
                  >
                    ✓ مسجلة بالنظام
                  </span>
                )}
                {!selectedCompany && companySearch.trim() && (
                  <span
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--accent)',
                      fontSize: 'var(--fs-1)',
                      fontWeight: 500,
                      background: 'var(--accent-soft)',
                      padding: '2px 8px',
                      borderRadius: 'var(--r-xs)',
                    }}
                  >
                    شركة خارجية
                  </span>
                )}
              </div>

              {/* Searchable Autocomplete Dropdown Results */}
              {isDropdownOpen && !editingStatement && !initialCompanyId && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    right: 0,
                    maxHeight: '220px',
                    overflowY: 'auto',
                    background: 'var(--surface)',
                    border: '1px solid var(--line)',
                    borderRadius: 'var(--r-sm)',
                    boxShadow: 'var(--sh-modal)',
                    zIndex: 99999,
                  }}
                >
                  {filteredCompanies.length === 0 ? (
                    <div
                      onMouseDown={e => {
                        e.preventDefault()
                        setSelectedCompany(null)
                        setIsDropdownOpen(false)
                      }}
                      style={{ padding: '12px 16px', fontSize: 'var(--fs-2)', color: 'var(--accent)', cursor: 'pointer', textAlign: 'center', fontWeight: 500 }}
                    >
                      + إضافة حسابات لشركة خارجية باسم: &quot;{companySearch.trim()}&quot;
                    </div>
                  ) : (
                    filteredCompanies.map(c => (
                      <div
                        key={c.id}
                        onMouseDown={e => {
                          e.preventDefault()
                          setSelectedCompany(c)
                          setCompanySearch(c.name)
                          setIsDropdownOpen(false)
                        }}
                        style={{
                          padding: '12px 16px',
                          fontSize: 'var(--fs-2)',
                          cursor: 'pointer',
                          borderBottom: '1px solid var(--line-soft)',
                          background: selectedCompany?.id === c.id ? 'var(--accent-soft)' : 'transparent',
                          color: 'var(--text)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span style={{ fontWeight: 500 }}>{c.name}</span>
                        <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)', background: 'var(--surface-2)', padding: '2px 8px', borderRadius: 'var(--r-xs)' }}>
                          {c.kind}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 2. Financial Statement Years Cards */}
            {editingStatement ? (
              /* Single Edit Mode Card */
              <div
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--r-lg)',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <div style={{ fontSize: 'var(--fs-3)', fontWeight: 700, color: 'var(--accent)', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
                  تعديل الحسابات الختامية لسنة {editYear}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                  <div className="field">
                    <label htmlFor="edit-fs-year" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>سنة الحسابات الختامية *</label>
                    <select
                      id="edit-fs-year"
                      className="input"
                      value={editYear}
                      onChange={e => setEditYear(Number(e.target.value))}
                      required
                    >
                      {yearOptions.map(y => (
                        <option key={y} value={y}>
                          سنة {y} {y === currentYear - 1 ? '(آخر سنة منتهية)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="edit-fs-rec" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>تاريخ استلام المستندات من العميل</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        id="edit-fs-rec"
                        type="date"
                        className="input"
                        value={editDateReceived}
                        onChange={e => setEditDateReceived(e.target.value)}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        onClick={() => setTodayDate(setEditDateReceived)}
                        className="btn btn-ghost"
                        style={{ padding: '0 12px', fontSize: 'var(--fs-1)', whiteSpace: 'nowrap' }}
                      >
                        اليوم
                      </button>
                    </div>
                  </div>
                </div>

                {/* Delivery Controls: Taxes & Registrar */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginTop: '8px' }}>
                  
                  {/* Tax Commission Delivery */}
                  <div style={{
                    background: editTaxSubmitted ? 'color-mix(in srgb, var(--ok-fill) 6%, transparent)' : 'var(--surface)',
                    border: `1px solid ${editTaxSubmitted ? 'color-mix(in srgb, var(--ok-fill) 30%, transparent)' : 'var(--line-soft)'}`,
                    borderRadius: 'var(--r-sm)',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', userSelect: 'none' }}>
                      <input
                        type="checkbox"
                        checked={editTaxSubmitted}
                        onChange={e => {
                          const checked = e.target.checked
                          setEditTaxSubmitted(checked)
                          if (checked && !editDateSubmittedTax) {
                            setEditDateSubmittedTax(baghdadDay())
                          }
                        }}
                        style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <div>
                        <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)' }}>
                          تم التسليم للهيئة العامة للضرائب <Mi n="account_balance" />
                        </div>
                        <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                          المهلة القصوى: 31/07/{editYear + 1}
                        </div>
                      </div>
                    </label>

                    {editTaxSubmitted && (
                      <div className="field" style={{ margin: 0 }}>
                        <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--text-2)' }}>تاريخ التسليم للضرائب</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input aria-label="تاريخ التسليم للضرائب"
                            type="date"
                            className="input"
                            value={editDateSubmittedTax}
                            onChange={e => setEditDateSubmittedTax(e.target.value)}
                            style={{ flex: 1, height: '36px', fontSize: 'var(--fs-2)' }}
                            required={editTaxSubmitted}
                          />
                          <button
                            type="button"
                            onClick={() => setTodayDate(setEditDateSubmittedTax)}
                            className="btn btn-ghost"
                            style={{ padding: '0 12px', fontSize: 'var(--fs-1)', whiteSpace: 'nowrap' }}
                          >
                            اليوم
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Registrar Delivery */}
                  <div style={{
                    background: editRegistrarSubmitted ? 'var(--accent-soft)' : 'var(--surface)',
                    border: `1px solid ${editRegistrarSubmitted ? 'color-mix(in srgb, var(--accent) 30%, transparent)' : 'var(--line-soft)'}`,
                    borderRadius: 'var(--r-sm)',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', userSelect: 'none' }}>
                      <input
                        type="checkbox"
                        checked={editRegistrarSubmitted}
                        onChange={e => {
                          const checked = e.target.checked
                          setEditRegistrarSubmitted(checked)
                          if (checked && !editDateSubmittedRegistrar) {
                            setEditDateSubmittedRegistrar(baghdadDay())
                          }
                        }}
                        style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <div>
                        <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)' }}>
                          تم التسليم لدائرة تسجيل الشركات <Mi n="domain" />
                        </div>
                        <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                          المهلة القصوى: 07/10/{editYear + 1}
                        </div>
                      </div>
                    </label>

                    {editRegistrarSubmitted && (
                      <div className="field" style={{ margin: 0 }}>
                        <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--text-2)' }}>تاريخ التسليم لمسجل الشركات</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input aria-label="تاريخ التسليم لمسجل الشركات"
                            type="date"
                            className="input"
                            value={editDateSubmittedRegistrar}
                            onChange={e => setEditDateSubmittedRegistrar(e.target.value)}
                            style={{ flex: 1, height: '36px', fontSize: 'var(--fs-2)' }}
                            required={editRegistrarSubmitted}
                          />
                          <button
                            type="button"
                            onClick={() => setTodayDate(setEditDateSubmittedRegistrar)}
                            className="btn btn-ghost"
                            style={{ padding: '0 12px', fontSize: 'var(--fs-1)', whiteSpace: 'nowrap' }}
                          >
                            اليوم
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                </div>

                <div className="field">
                  <label htmlFor="edit-fs-notes" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>ملاحظات إضافية (اختياري)</label>
                  <input
                    id="edit-fs-notes"
                    type="text"
                    className="input"
                    value={editNotes}
                    onChange={e => setEditNotes(e.target.value)}
                    placeholder="أية ملاحظات خاصة بالميزانية..."
                  />
                </div>
              </div>
            ) : (
              /* Multi-Year Cards List */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {rows.map(row => (
                  <div
                    key={row.rowId}
                    style={{
                      background: 'var(--surface-2)',
                      border: '1px solid var(--line)',
                      borderRadius: 'var(--r-lg)',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '16px',
                      boxShadow: 'var(--sh-card)',
                    }}
                  >
                    {/* Card Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-fill)' }} />
                        <span style={{ fontSize: 'var(--fs-3)', fontWeight: 700, color: 'var(--text)' }}>
                          الحسابات الختامية لسنة {row.year}
                        </span>
                      </div>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.rowId)}
                          style={{
                            border: 'none',
                            background: 'none',
                            color: 'var(--bad)',
                            cursor: 'pointer',
                            fontSize: 'var(--fs-1)',
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          ✕ حذف هذه السنة
                        </button>
                      )}
                    </div>

                    {/* 2-Column Inputs Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                      <div className="field">
                        <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>سنة الميزانية *</label>
                        <select aria-label="سنة الميزانية"
                          className="input"
                          value={row.year}
                          onChange={e => handleRowChange(row.rowId, 'year', Number(e.target.value))}
                          required
                        >
                          {yearOptions.map(y => (
                            <option key={y} value={y}>
                              سنة {y} {y === currentYear - 1 ? '(آخر سنة منتهية)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>تاريخ الاستلام من العميل</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input aria-label="تاريخ الاستلام من العميل"
                            type="date"
                            className="input"
                            value={row.date_received}
                            onChange={e => handleRowChange(row.rowId, 'date_received', e.target.value)}
                            style={{ flex: 1 }}
                          />
                          <button
                            type="button"
                            onClick={() => handleRowChange(row.rowId, 'date_received', baghdadDay())}
                            className="btn btn-ghost"
                            style={{ padding: '0 12px', fontSize: 'var(--fs-1)', whiteSpace: 'nowrap' }}
                          >
                            اليوم
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Dual Delivery Cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '12px' }}>
                      
                      {/* Taxes Delivery Switch */}
                      <div style={{
                        background: row.tax_submitted ? 'color-mix(in srgb, var(--ok-fill) 6%, transparent)' : 'var(--surface)',
                        border: `1px solid ${row.tax_submitted ? 'color-mix(in srgb, var(--ok-fill) 30%, transparent)' : 'var(--line-soft)'}`,
                        borderRadius: 'var(--r-sm)',
                        padding: '12px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', userSelect: 'none' }}>
                          <input
                            type="checkbox"
                            checked={row.tax_submitted}
                            onChange={e => handleRowChange(row.rowId, 'tax_submitted', e.target.checked)}
                            style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                          />
                          <div>
                            <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)' }}>
                              تم التسليم للضرائب <Mi n="account_balance" />
                            </div>
                            <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                              المهلة: 31/07/{row.year + 1}
                            </div>
                          </div>
                        </label>

                        {row.tax_submitted && (
                          <div className="field" style={{ margin: 0 }}>
                            <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--text-2)' }}>تاريخ التسليم للضرائب</label>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <input aria-label="تاريخ التسليم للضرائب"
                                type="date"
                                className="input"
                                value={row.date_submitted_tax}
                                onChange={e => handleRowChange(row.rowId, 'date_submitted_tax', e.target.value)}
                                style={{ flex: 1, height: '36px', fontSize: 'var(--fs-2)' }}
                                required={row.tax_submitted}
                              />
                              <button
                                type="button"
                                onClick={() => handleRowChange(row.rowId, 'date_submitted_tax', baghdadDay())}
                                className="btn btn-ghost"
                                style={{ padding: '0 12px', fontSize: 'var(--fs-1)', whiteSpace: 'nowrap' }}
                              >
                                اليوم
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Registrar Delivery Switch */}
                      <div style={{
                        background: row.registrar_submitted ? 'var(--accent-soft)' : 'var(--surface)',
                        border: `1px solid ${row.registrar_submitted ? 'color-mix(in srgb, var(--accent) 30%, transparent)' : 'var(--line-soft)'}`,
                        borderRadius: 'var(--r-sm)',
                        padding: '12px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', userSelect: 'none' }}>
                          <input
                            type="checkbox"
                            checked={row.registrar_submitted}
                            onChange={e => handleRowChange(row.rowId, 'registrar_submitted', e.target.checked)}
                            style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                          />
                          <div>
                            <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--text)' }}>
                              تم التسليم لمسجل الشركات <Mi n="domain" />
                            </div>
                            <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                              المهلة: 07/10/{row.year + 1}
                            </div>
                          </div>
                        </label>

                        {row.registrar_submitted && (
                          <div className="field" style={{ margin: 0 }}>
                            <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--text-2)' }}>تاريخ التسليم لمسجل الشركات</label>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <input aria-label="تاريخ التسليم لمسجل الشركات"
                                type="date"
                                className="input"
                                value={row.date_submitted_registrar}
                                onChange={e => handleRowChange(row.rowId, 'date_submitted_registrar', e.target.value)}
                                style={{ flex: 1, height: '36px', fontSize: 'var(--fs-2)' }}
                                required={row.registrar_submitted}
                              />
                              <button
                                type="button"
                                onClick={() => handleRowChange(row.rowId, 'date_submitted_registrar', baghdadDay())}
                                className="btn btn-ghost"
                                style={{ padding: '0 12px', fontSize: 'var(--fs-1)', whiteSpace: 'nowrap' }}
                              >
                                اليوم
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                    </div>

                    <div className="field">
                      <label style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>ملاحظات إضافية (اختياري)</label>
                      <input aria-label="ملاحظات إضافية (اختياري)"
                        type="text"
                        className="input"
                        value={row.notes}
                        onChange={e => handleRowChange(row.rowId, 'notes', e.target.value)}
                        placeholder="أية ملاحظات خاصة بالميزانية..."
                      />
                    </div>
                  </div>
                ))}

                {/* Bottom Add Another Year Button */}
                <button
                  type="button"
                  onClick={handleAddRow}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 'var(--r-sm)',
                    border: '1px dashed var(--accent)',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    fontSize: 'var(--fs-3)',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Icon name="plus" />
                  <span>إضافة سنة مالية أخرى</span>
                </button>
              </div>
            )}
          </div>

          {/* Sticky Fixed Footer */}
          <div className="modal-foot" style={{ flex: 'none', borderTop: '1px solid var(--line-soft)', padding: '16px 24px', background: 'var(--surface-2)' }}>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '8px 24px' }}>
              {loading ? 'جاري الحفظ...' : editingStatement ? 'حفظ التعديلات' : `حفظ الحسابات الختامية (${editingStatement ? 1 : rows.length} سنوات)`}
            </button>
            <button type="button" onClick={onClose} className="btn btn-ghost" disabled={loading}>
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
