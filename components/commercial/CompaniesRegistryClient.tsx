'use client'

import { activeManagerName } from '@/lib/company-manager'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { PageHeader } from '@/components/ui/PageHeader'
import { KpiCard } from '@/components/ui/KpiCard'
import { DataPanel } from '@/components/ui/DataPanel'
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/Icon'
import { Empty } from '@/components/ui/Empty'
import type { CompanyWithWorkflow } from '@/types/database'
import { formatDate, formatMoney } from '@/lib/constants'
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const AddEstablishedCompanyModal = dynamic(() => import('./AddEstablishedCompanyModal'), { ssr: false })
// نافذة كبيرة: تُحمَّل عند الحاجة فقط (لا تثقل تحميل الصفحة)
const CompanyDetailsModal = dynamic(() => import('./CompanyDetailsModal'), { ssr: false })

interface Props {
  companies: CompanyWithWorkflow[]
}

export default function CompaniesRegistryClient({ companies = [] }: Props) {
  const router = useRouter()
  const [companiesList, setCompaniesList] = useState<CompanyWithWorkflow[]>(companies)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterKind, setFilterKind] = useState<string>('all')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)

  useEffect(() => {
    setCompaniesList(companies)
  }, [companies])

  // Details & Edit Modal State
  const [selectedCompanyForDetails, setSelectedCompanyForDetails] = useState<CompanyWithWorkflow | null>(null)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)

  const openDetails = (company: CompanyWithWorkflow) => {
    setSelectedCompanyForDetails(company)
    setIsDetailsModalOpen(true)
  }

  const filteredCompanies = companiesList.filter(c => {
    const activeMgr = activeManagerName(c)
    const matchSearch =
      c.name.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      activeMgr.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      (c.cert_no && c.cert_no.includes(searchTerm.trim())) ||
      (c.registrar_no && c.registrar_no.includes(searchTerm.trim())) ||
      (c.tax_no && c.tax_no.includes(searchTerm.trim()))

    if (!matchSearch) return false

    if (filterKind === 'all') return true
    if (filterKind === 'limited') return c.kind === 'محدودة'
    if (filterKind === 'sole') return c.kind === 'فردية'
    if (filterKind === 'has_fs') return c.financial_statements_enabled || Boolean(c.last_completed_fs_year)
    return true
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      <PageHeader
        icon="domain"
        tone="emerald"
        title="سجل الشركات"
        subtitle="المرجع الموحد للشركات المتأسسة والمسجلة بنظام المكتب — اضغط على أي شركة لفتح وتعديل أو حذف تفاصيلها"
        actions={
          <>
<div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsAddModalOpen(true)}
            style={{ padding: '8px 18px', fontSize: '13.5px', fontWeight: 700 }}
          >
            <Icon name="plus" />
            <span>إضافة شركة</span>
          </button>
        </div>
          </>
        }
      />

      {/* المؤشرات — البطاقة الموحدة */}
      <div className="kpi-grid cols-3">
        <KpiCard featured label="الشركات المسجلة" value={companiesList.length} icon="domain" tone="emerald" hint="كل الشركات المؤسسة" />
        <KpiCard label="مدرجة بالحسابات الختامية" value={companiesList.filter(c => c.financial_statements_enabled || c.last_completed_fs_year).length} icon="receipt_long" tone="indigo" hint="الحسابات الختامية" href="/commercial/financial-statements" />
        <KpiCard label="محدودة المسؤولية" value={companiesList.filter(c => c.kind !== 'فردية').length} icon="history_edu" tone="blue" hint="قسم المحدودة" href="/commercial/llc" />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ position: 'relative', minWidth: '280px', flex: 1, maxWidth: '450px' }}>
          <span style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none', display: 'flex', alignItems: 'center' }}>
            <Icon name="search" />
          </span>
          <input aria-label="ابحث بالاسم، المدير المفوض، رقم الشهادة، مسجل الشركات، أو الضريبة"
            type="text"
            className="input search-input"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="ابحث بالاسم، المدير المفوض، رقم الشهادة، مسجل الشركات، أو الضريبة..."
            style={{ paddingRight: '44px', paddingLeft: '14px', fontSize: '13px' }}
          />
        </div>

        {/* Filter Chips */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setFilterKind('all')}
            className={`btn ${filterKind === 'all' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            الكل ({companiesList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterKind('limited')}
            className={`btn ${filterKind === 'limited' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            شركات محدودة
          </button>
          <button
            type="button"
            onClick={() => setFilterKind('sole')}
            className={`btn ${filterKind === 'sole' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            مشاريع فردية
          </button>
          <button
            type="button"
            onClick={() => setFilterKind('has_fs')}
            className={`btn ${filterKind === 'has_fs' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            لديها ميزانيات
          </button>
        </div>
      </div>

      {/* Companies Standard Strip Table */}
      <DataPanel icon="domain" title="سجل الشركات" subtitle="الشركات المتأسسة وبيانات مدرائها المفوضين" count={filteredCompanies.length} total={companiesList.length} unit="شركة">
        {filteredCompanies.length === 0 ? (
          <div className="p-8">
            <Empty
              icon="build2"
              title="لا توجد شركات مطابقة في قسم الشركات"
              text="اضغط زر «إضافة شركة» لإضافة شركة متأسسة جديدة مع كافة بيانات المساهمين والمدير والشهادة والميزانيات."
            />
          </div>
        ) : (
          <>
          {/* الموبايل: بطاقات مصمّمة بدل الجدول المكدّس */}
          <div className="com-list">
            {filteredCompanies.map(co => {
              const activeManager = co.managers?.find(m => m.active)?.name || co.managers?.[0]?.name || null
              return (
                <article
                  key={co.id}
                  className="com-card"
                  onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) openDetails(co) }}
                >
                  <header className="com-head">
                    <span className="com-ico material-symbols-outlined" aria-hidden>domain</span>
                    <div className="com-title">
                      <Link href={`/commercial/companies/${co.id}`} title="فتح الملف الشامل للشركة">{co.name}</Link>
                      <div className="com-sub">
                        <span className="com-kind">{co.kind ?? 'محدودة'}</span>
                        {activeManager && <span className="com-mgr"><span className="material-symbols-outlined" aria-hidden>person</span>{activeManager}</span>}
                      </div>
                    </div>
                    <button type="button" className="com-edit" onClick={() => openDetails(co)} aria-label="تعديل بيانات الشركة" title="تعديل بيانات الشركة">
                      <span className="material-symbols-outlined" aria-hidden>edit</span>
                    </button>
                  </header>
                  <div className="com-capital">
                    <span>رأس المال</span>
                    <b className="num">{co.capital ? formatMoney(co.capital) : '—'}</b>
                  </div>
                  <dl className="com-grid">
                    <div><dt>الشهادة</dt><dd className="num">{co.cert_no ? <>{co.cert_no}{co.cert_date && <small>{formatDate(co.cert_date)}</small>}</> : <span className="com-muted">—</span>}</dd></div>
                    <div><dt>رقم الضرائب</dt><dd className="num">{co.tax_no || <span className="com-muted">—</span>}</dd></div>
                    <div><dt>مسجل الشركات</dt><dd className="num">{co.registrar_no || <span className="com-muted">—</span>}</dd></div>
                    <div><dt>الميزانيات</dt><dd>{co.last_completed_fs_year
                      ? <span className="com-fs num">ميزانية {co.last_completed_fs_year}</span>
                      : <span className="com-muted">غير مدرجة</span>}</dd></div>
                  </dl>
                </article>
              )
            })}
          </div>
          <div className="w-full overflow-x-auto com-table">
            <table className="stackable w-full border-collapse text-right text-xs table-auto">
              <thead>
                <tr className="border-b border-[var(--border-soft)] bg-[color:color-mix(in_srgb,var(--surface-2)_90%,transparent)] text-xs text-[var(--text-2)] font-bold">
                  <th className="py-3 px-3 text-right">اسم الشركة</th>
                  <th className="py-3 px-2 text-center">النوع</th>
                  <th className="py-3 px-2 text-center">المدير المفوض</th>
                  <th className="py-3 px-2 text-center">رأس المال</th>
                  <th className="py-3 px-2 text-center">مسجل الشركات</th>
                  <th className="py-3 px-2 text-center">رقم الضرائب</th>
                  <th className="py-3 px-2 text-center">الشهادة</th>
                  <th className="py-3 px-2 text-center">الميزانيات</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {filteredCompanies.map(co => {
                  const activeManager = co.managers?.find(m => m.active)?.name || co.managers?.[0]?.name || '—'

                  return (
                    <tr
                      key={co.id}
                      onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) openDetails(co) }}
                      className="id-row hover:bg-[color:color-mix(in_srgb,var(--accent)_4%,transparent)] dark:hover:bg-[color:color-mix(in_srgb,var(--accent)_8%,transparent)] transition-colors duration-150"
                      title="اضغط لعرض وتعديل أو حذف تفاصيل الشركة"
                    >
                      {/* Company Name */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent-soft)] to-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] border border-[color:color-mix(in_srgb,var(--accent)_20%,transparent)] text-[var(--accent)] flex items-center justify-center shrink-0 shadow-xs">
                            <span className="material-symbols-outlined text-[17px]">domain</span>
                          </div>
                          <Link href={`/commercial/companies/${co.id}`} className="id-co-link font-bold text-[13.5px] text-[var(--text)] leading-snug break-words whitespace-normal" title="فتح الملف الشامل للشركة">
                            {co.name}
                          </Link>
                        </div>
                      </td>

                      {/* Kind */}
                      <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap">
                        <span className="text-[12px] font-bold text-[var(--text-2)] bg-[var(--surface-2)] px-2 py-0.5 rounded-full border border-[var(--border-soft)]">
                          {co.kind ?? 'محدودة'}
                        </span>
                      </td>

                      {/* Manager */}
                      <td className="py-2.5 px-2 text-center align-middle font-bold text-[12px] text-[var(--text)] break-words whitespace-normal" title={activeManager}>
                        {activeManager}
                      </td>

                      {/* Capital */}
                      <td className="py-2.5 px-2 text-center align-middle font-black text-[var(--ok)] num whitespace-nowrap text-xs">
                        {co.capital ? formatMoney(co.capital) : '—'}
                      </td>

                      {/* Registrar No */}
                      <td className="py-2.5 px-2 text-center align-middle font-bold num whitespace-nowrap text-xs">
                        {co.registrar_no ? (
                          <span className="bg-[var(--surface-2)] text-[var(--text-2)] px-1.5 py-0.5 rounded border border-[var(--border-soft)] text-[12px]">
                            {co.registrar_no}
                          </span>
                        ) : '—'}
                      </td>

                      {/* Tax No */}
                      <td className="py-2.5 px-2 text-center align-middle font-bold num whitespace-nowrap text-xs">
                        {co.tax_no ? (
                          <span className="bg-[var(--surface-2)] text-[var(--text-2)] px-1.5 py-0.5 rounded border border-[var(--border-soft)] text-[12px]">
                            {co.tax_no}
                          </span>
                        ) : '—'}
                      </td>

                      {/* Cert No & Date */}
                      <td className="py-2.5 px-2 text-center align-middle text-xs font-semibold num whitespace-nowrap">
                        {co.cert_no ? (
                          <span>
                            {co.cert_no} <span className="text-[var(--text-3)] text-[12px]">({co.cert_date ? formatDate(co.cert_date) : ''})</span>
                          </span>
                        ) : '—'}
                      </td>

                      {/* Financial Statements */}
                      <td className="py-2.5 px-2 text-center align-middle whitespace-nowrap">
                        {co.last_completed_fs_year ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-bold bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] border border-[color:color-mix(in_srgb,var(--accent)_20%,transparent)]">
                            ميزانية {co.last_completed_fs_year}
                          </span>
                        ) : (
                          <span className="text-[var(--text-3)] text-[12px]">غير مدرجة</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-3 text-left align-middle whitespace-nowrap">
                        <div className="id-actions">
                          <button type="button" onClick={() => openDetails(co)} className="id-icon-btn" title="تعديل بيانات الشركة" aria-label="تعديل بيانات الشركة">
                            <span className="material-symbols-outlined" aria-hidden>edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </DataPanel>

      {/* Add Established Company Modal */}
      {isAddModalOpen && (
        <AddEstablishedCompanyModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={(newCompany) => {
            if (newCompany && newCompany.id) {
              setCompaniesList(prev => [newCompany, ...prev.filter(c => c.id !== newCompany.id)])
            }
            router.refresh()
          }}
        />
      )}

      {/* Company Details & Edit Modal */}
      {selectedCompanyForDetails && isDetailsModalOpen && (
        <CompanyDetailsModal
          company={selectedCompanyForDetails}
          isOpen={isDetailsModalOpen}
          onClose={() => {
            setIsDetailsModalOpen(false)
            setSelectedCompanyForDetails(null)
            router.refresh()
          }}
          onDelete={(deletedId: string) => {
            setCompaniesList(prev => prev.filter(c => c.id !== deletedId))
          }}
        />
      )}
    </div>
  )
}
