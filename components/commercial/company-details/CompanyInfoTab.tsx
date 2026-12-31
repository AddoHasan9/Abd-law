'use client'

/** تبويب البيانات الأساسية */
import type { Dispatch, SetStateAction } from 'react'
import type { CompanyWithWorkflow } from '@/types/database'
import { type ShareholderRow } from '@/lib/shareholders'
import ShareholdersEditor from '@/components/commercial/ShareholdersEditor'
import ReservationLetterField from '@/components/commercial/ReservationLetterField'
import { AttachmentField } from '@/components/ui/AttachmentField'

interface Props {
  company: CompanyWithWorkflow
  certNo: string
  certDate: string
  depositReleasedAt: string
  barcodeUrl: string | null
  setBarcodePreviewOpen: Dispatch<SetStateAction<boolean>>
  isBarcodePdf: boolean
  handleDownloadBarcode: () => void
  name: string
  setName: Dispatch<SetStateAction<string>>
  kind: string
  setKind: Dispatch<SetStateAction<string>>
  capital: string
  handleCapitalChange: (rawVal: string) => void
  shareholders: ShareholderRow[]
  setShareholders: Dispatch<SetStateAction<ShareholderRow[]>>
  registrarNo: string
  setRegistrarNo: Dispatch<SetStateAction<string>>
  taxNo: string
  setTaxNo: Dispatch<SetStateAction<string>>
  setCertNo: Dispatch<SetStateAction<string>>
  setCertDate: Dispatch<SetStateAction<string>>
  setDepositReleasedAt: Dispatch<SetStateAction<string>>
  manager: string
  setManager: Dispatch<SetStateAction<string>>
  phone: string
  setPhone: Dispatch<SetStateAction<string>>
  activity: string
  setActivity: Dispatch<SetStateAction<string>>
  address: string
  setAddress: Dispatch<SetStateAction<string>>
  hasReservationLetter: boolean
  setHasReservationLetter: Dispatch<SetStateAction<boolean>>
  reservationGovernorate: string
  setReservationGovernorate: Dispatch<SetStateAction<string>>
}

export default function CompanyInfoTab({ company, certNo, certDate, depositReleasedAt, barcodeUrl, setBarcodePreviewOpen, isBarcodePdf, handleDownloadBarcode, name, setName, kind, setKind, capital, handleCapitalChange, shareholders, setShareholders, registrarNo, setRegistrarNo, taxNo, setTaxNo, setCertNo, setCertDate, setDepositReleasedAt, manager, setManager, phone, setPhone, activity, setActivity, address, setAddress, hasReservationLetter, setHasReservationLetter, reservationGovernorate, setReservationGovernorate }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      
      {/* شارة إطلاق الوديعة وتاريخ الإكمال والباركود */}
      {company.deposit_released && (
        <div
          style={{
            background: 'color-mix(in srgb, var(--ok-fill) 8%, transparent)',
            border: '1px solid color-mix(in srgb, var(--ok-fill) 25%, transparent)',
            padding: '16px 16px',
            borderRadius: 'var(--r-sm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--r-sm)',
                background: 'var(--ok-fill)',
                color: 'var(--on-fill)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <span className="material-symbols-outlined text-xl">check_circle</span>
            </div>
            <div>
              <div style={{ fontSize: 'var(--fs-3)', fontWeight: 500, color: 'var(--ok)' }}>
                تم إطلاق الوديعة واكتمال تأسيس الشركة بنجاح ✓
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--text-2)] mt-0.5 flex-wrap">
                {certNo && (
                  <span>
                    رقم الشهادة: <strong className="num text-[var(--text)]">{certNo}</strong>
                  </span>
                )}
                {certDate && (
                  <span>
                    تاريخ الشهادة: <strong className="num text-[var(--text)]">{certDate}</strong>
                  </span>
                )}
                <span>
                  تاريخ إطلاق الوديعة: <strong className="num text-[var(--ok)]">{depositReleasedAt ? depositReleasedAt.slice(0, 10) : (company.deposit_released_at ? company.deposit_released_at.slice(0, 10) : 'أُطلقت')}</strong>
                </span>
              </div>
            </div>
          </div>

          {barcodeUrl && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--surface)', padding: '8px 12px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)', flexWrap: 'wrap' }}>
              <div
                onClick={() => setBarcodePreviewOpen(true)}
                style={{
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
                title="اضغط للمعاينة والتكبير"
              >
                {isBarcodePdf ? (
                  <div style={{ width: '34px', height: '34px', borderRadius: 'var(--r-xs)', background: 'color-mix(in srgb, var(--bad-fill) 12%, transparent)', color: 'var(--bad)', display: 'grid', placeItems: 'center' }}>
                    <span className="material-symbols-outlined text-xl">picture_as_pdf</span>
                  </div>
                ) : (
                  <img
                    src={barcodeUrl}
                    alt="Company Barcode"
                    style={{ height: '36px', maxWidth: '60px', objectFit: 'contain', borderRadius: 'var(--r-xs)', border: '1px solid var(--line-soft)' }}
                  />
                )}
                <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text)', fontWeight: 500 }}>
                  {isBarcodePdf ? 'مستند PDF الوديعة الرسمي' : 'باركود / QR الشركة الرسمي'}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
                <button
                  type="button"
                  onClick={() => setBarcodePreviewOpen(true)}
                  className="btn btn-ghost"
                  style={{ fontSize: 'var(--fs-1)', padding: '4px 8px', color: 'var(--accent)' }}
                >
                  <span className="material-symbols-outlined text-sm">visibility</span>
                  <span>معاينة</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBarcode}
                  className="btn btn-ghost"
                  style={{ fontSize: 'var(--fs-1)', padding: '4px 8px', color: 'var(--ok)' }}
                >
                  <span className="material-symbols-outlined text-sm">download</span>
                  <span>تحميل</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="field">
        <label htmlFor="modal-name">اسم الشركة الرسمي (بالعربي) *</label>
        <input id="modal-name" type="text" className="input" value={name} onChange={e => setName(e.target.value)} required />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="field">
          <label htmlFor="modal-kind">نوع الشركة</label>
          <select id="modal-kind" className="input" value={kind} onChange={e => setKind(e.target.value)}>
            <option value="محدودة">محدودة (م.م)</option>
            <option value="فردية">فردية (شخص واحد)</option>
            <option value="تضامنية">تضامنية</option>
            <option value="مساهِمة">مساهِمة</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="modal-capital">رأس المال (د.ع) *</label>
          <input
            id="modal-capital"
            type="text"
            className="input num"
            value={capital}
            onChange={e => handleCapitalChange(e.target.value)}
            placeholder="50,000,000"
          />
        </div>
      </div>

      <ShareholdersEditor idPrefix="edit-sh" rows={shareholders} capital={capital} onChange={setShareholders} requireNames />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="field">
          <label htmlFor="modal-reg-no">رقم الشركة في مسجل الشركات</label>
          <input id="modal-reg-no" type="text" className="input num" value={registrarNo} onChange={e => setRegistrarNo(e.target.value)} placeholder="مثال: م.ش / 54201" />
        </div>

        <div className="field">
          <label htmlFor="modal-tax-no">رقم الشركة في الهيئة العامة للضرائب</label>
          <input id="modal-tax-no" type="text" className="input num" value={taxNo} onChange={e => setTaxNo(e.target.value)} placeholder="مثال: 90034182" />
        </div>
      </div>

      {/* بيانات شهادة التأسيس والوديعة الرسمية */}
      <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-xl text-[var(--accent)]">workspace_premium</span>
          <span className="text-xs font-medium text-[var(--text)]">بيانات شهادة التأسيس والوديعة الرسمية</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="modal-info-certno">رقم شهادة التأسيس</label>
            <input
              id="modal-info-certno"
              type="text"
              className="input num font-medium"
              value={certNo}
              onChange={e => setCertNo(e.target.value)}
              placeholder="مثال: 2026/5108/ت"
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="modal-info-certdate">تاريخ شهادة التأسيس</label>
            <input
              id="modal-info-certdate"
              type="date"
              className="input num font-medium"
              value={certDate}
              onChange={e => setCertDate(e.target.value)}
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="modal-info-deposit-date">تاريخ إطلاق الوديعة</label>
            <input
              id="modal-info-deposit-date"
              type="date"
              className="input num font-medium"
              value={depositReleasedAt ? depositReleasedAt.slice(0, 10) : ''}
              onChange={e => setDepositReleasedAt(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="field">
          <label htmlFor="modal-mgr">المدير المفوض</label>
          <input id="modal-mgr" type="text" className="input" value={manager} onChange={e => setManager(e.target.value)} placeholder="أدخل اسم المدير المفوض" />
        </div>

        <div className="field">
          <label htmlFor="modal-phone">رقم هاتف المتابعة</label>
          <input id="modal-phone" type="text" className="input num" value={phone} onChange={e => setPhone(e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="modal-act">نشاط الشركة</label>
        <input id="modal-act" type="text" className="input" value={activity} onChange={e => setActivity(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="modal-addr">عنوان الشركة</label>
        <input id="modal-addr" type="text" className="input" value={address} onChange={e => setAddress(e.target.value)} placeholder="مثال: بغداد - الكرادة - شارع العرصات" />
      </div>

      <ReservationLetterField id="details-reservation-gov" has={hasReservationLetter} onHas={setHasReservationLetter} governorate={reservationGovernorate} onGovernorate={setReservationGovernorate} />
      {/* عقد التأسيس (مرفق اختياري) */}
      <AttachmentField
        entity="company_contract"
        entityId={company.id}
        label="عقد التأسيس"
        hint="PDF أو صورة — الحد الأقصى 5 ميغابايت"
      />
    </div>
  )
}
