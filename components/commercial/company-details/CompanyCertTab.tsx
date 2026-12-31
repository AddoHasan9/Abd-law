'use client'

/** تبويب الشهادة والوديعة */
import type { Dispatch, SetStateAction } from 'react'
import { Icon } from '@/components/ui/Icon'
import type { CompanyWithWorkflow } from '@/types/database'
import CompanyClearance from '@/components/clearance/CompanyClearance'
import { AttachmentField } from '@/components/ui/AttachmentField'

interface Props {
  certNo: string
  setCertNo: Dispatch<SetStateAction<string>>
  certDate: string
  setCertDate: Dispatch<SetStateAction<string>>
  company: CompanyWithWorkflow
  handleReleaseDeposit: () => Promise<void>
  loading: boolean
  depositReleasedAt: string
  barcodeUrl: string | null
  setBarcodePreviewOpen: Dispatch<SetStateAction<boolean>>
  isBarcodePdf: boolean
  handleDownloadBarcode: () => void
}

export default function CompanyCertTab({ certNo, setCertNo, certDate, setCertDate, company, handleReleaseDeposit, loading, depositReleasedAt, barcodeUrl, setBarcodePreviewOpen, isBarcodePdf, handleDownloadBarcode }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ background: 'var(--surface-2)', padding: '16px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ flex: 'none', width: '34px', height: '34px', borderRadius: 'var(--r-sm)', background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center' }}>
            <Icon name="doc" />
          </div>
          <div>
            <h4 style={{ fontSize: 'var(--fs-3)', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
              بيانات شهادة التأسيس وإطلاق مسار الوديعة
            </h4>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
              أدخل رقم وتاريخ شهادة التأسيس للتحويل المباشر إلى قسم إطلاق الوديعة ومتابعة المحطات
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="modal-certno" style={{ fontWeight: 500, color: 'var(--text-2)' }}>رقم شهادة التأسيس</label>
            <input
              id="modal-certno"
              type="text"
              className="input num"
              value={certNo}
              onChange={e => setCertNo(e.target.value)}
              placeholder="مثال: 2026/5108/ت"
              autoFocus
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="modal-certdate" style={{ fontWeight: 500, color: 'var(--text-2)' }}>تاريخ شهادة التأسيس</label>
            <input
              id="modal-certdate"
              type="date"
              className="input"
              value={certDate}
              onChange={e => setCertDate(e.target.value)}
            />
          </div>
        </div>

        {/* صورة شهادة التأسيس (مرفق اختياري) */}
        <AttachmentField
          entity="company_certificate"
          entityId={company.id}
          label="صورة شهادة التأسيس"
          hint="JPG أو PNG أو PDF — تُصغَّر الصور تلقائياً"
        />

        {!company.deposit_released && (
          <div style={{ paddingTop: '8px' }}>
            <button
              type="button"
              onClick={handleReleaseDeposit}
              disabled={loading}
              className="btn btn-primary w-full"
            >
              <span className="material-symbols-outlined text-xl">send</span>
              <span>{loading ? 'جاري الحفظ والتحويل...' : 'حفظ الشهادة وبدء إطلاق الوديعة'}</span>
            </button>
          </div>
        )}
      </div>

      {/* حالة الوديعة وإطلاقها */}
      {company.deposit_released && (
        <div style={{ background: 'var(--ok-soft)', border: '1px solid var(--ok)', padding: '16px', borderRadius: 'var(--r-sm)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ fontSize: 'var(--fs-3)', fontWeight: 500, color: 'var(--ok)' }}>
              ✓ تم إطلاق الوديعة بنجاح وأصبحت الشركة ضمن الشركات المؤسسة المعتمدة
            </div>
            <span className="tag tag-ok" style={{ fontSize: 'var(--fs-1)', fontWeight: 500 }}>
              تاريخ إطلاق الوديعة: {depositReleasedAt ? depositReleasedAt.slice(0, 10) : (company.deposit_released_at ? company.deposit_released_at.slice(0, 10) : 'أُطلقت')}
            </span>
          </div>
          {barcodeUrl && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px', background: 'var(--surface)', padding: '12px 16px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)', flexWrap: 'wrap' }}>
              <div
                onClick={() => setBarcodePreviewOpen(true)}
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                title="اضغط للمعاينة والتكبير"
              >
                {isBarcodePdf ? (
                  <div style={{ width: '36px', height: '36px', borderRadius: 'var(--r-xs)', background: 'color-mix(in srgb, var(--bad-fill) 12%, transparent)', color: 'var(--bad)', display: 'grid', placeItems: 'center' }}>
                    <span className="material-symbols-outlined text-xl">picture_as_pdf</span>
                  </div>
                ) : (
                  <img
                    src={barcodeUrl}
                    alt="Barcode"
                    style={{ maxHeight: '44px', maxWidth: '70px', objectFit: 'contain', borderRadius: 'var(--r-xs)', border: '1px solid var(--line-soft)' }}
                  />
                )}
                <div>
                  <div style={{ fontSize: 'var(--fs-2)', color: 'var(--text)', fontWeight: 500 }}>
                    {isBarcodePdf ? 'مستند PDF الوديعة الرسمي' : 'باركود / QR الشركة المسجل'}
                  </div>
                  <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>المحطة الرابعة لإطلاق الوديعة</span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
                <button
                  type="button"
                  onClick={() => setBarcodePreviewOpen(true)}
                  className="btn btn-ghost"
                  style={{ fontSize: 'var(--fs-1)', padding: '4px 12px', color: 'var(--accent)' }}
                >
                  <span className="material-symbols-outlined text-sm">visibility</span>
                  <span>معاينة</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBarcode}
                  className="btn btn-ghost"
                  style={{ fontSize: 'var(--fs-1)', padding: '4px 12px', color: 'var(--ok)' }}
                >
                  <span className="material-symbols-outlined text-sm">download</span>
                  <span>تحميل</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <CompanyClearance companyId={company.id} />
      {/* كتاب إطلاق الوديعة (مرفق اختياري) */}
      <AttachmentField
        entity="deposit_letter"
        entityId={company.id}
        label="كتاب إطلاق الوديعة"
        hint="صورة أو PDF لكتاب المصرف — تُصغَّر الصور تلقائياً"
      />
    </div>
  )
}
