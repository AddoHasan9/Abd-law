'use client'

/** معاينة باركود الشركة أو مستند الوديعة */
import type { Dispatch, SetStateAction } from 'react'
import type { CompanyWithWorkflow } from '@/types/database'
import { Portal } from '@/components/ui/Portal'
import { Icon } from '@/components/ui/Icon'

interface Props {
  setBarcodePreviewOpen: Dispatch<SetStateAction<boolean>>
  isBarcodePdf: boolean
  company: CompanyWithWorkflow
  barcodeUrl: string
  handleDownloadBarcode: () => void
  handleOpenBarcodeTab: () => void
}

export default function BarcodePreview({ setBarcodePreviewOpen, isBarcodePdf, company, barcodeUrl, handleDownloadBarcode, handleOpenBarcodeTab }: Props) {
  return (
    <Portal>
    <div
      id="modal-root"
      className="on"
      style={{ position: 'fixed', inset: 0, zIndex: 999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <div
        className="modal-veil"
        onClick={() => setBarcodePreviewOpen(false)}
        role="presentation"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(6px)' }}
      />
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          background: 'var(--surface)',
          padding: '24px',
          borderRadius: 'var(--r-lg)',
          maxWidth: isBarcodePdf ? '880px' : '620px',
          width: '92vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          boxShadow: 'var(--sh-modal)',
          border: '1px solid var(--line)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="material-symbols-outlined text-[var(--ok)] text-xl">
              {isBarcodePdf ? 'picture_as_pdf' : 'qr_code_2'}
            </span>
            <div>
              <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700, color: 'var(--text)' }}>
                {isBarcodePdf ? 'معاينة مستند PDF الوديعة الرسمي' : 'معاينة باركود / QR الشركة الرسمي'}
              </h3>
              <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                {company.name}، المحطة الرابعة لإطلاق الوديعة
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBarcodePreviewOpen(false)}
            className="icon-btn"
            aria-label="إغلاق"
          >
            <Icon name="x" />
          </button>
        </div>

        <div
          style={{
            background: isBarcodePdf ? 'var(--surface-2)' : 'var(--surface)',
            padding: isBarcodePdf ? 0 : '16px',
            borderRadius: 'var(--r-sm)',
            display: 'grid',
            placeItems: 'center',
            overflow: 'auto',
            maxHeight: '62vh',
            border: '1px solid var(--line-soft)',
          }}
        >
          {isBarcodePdf ? (
            <iframe
              src={barcodeUrl}
              style={{ width: '100%', height: '520px', borderRadius: 'var(--r-sm)', border: 'none' }}
              title="PDF Viewer"
            />
          ) : (
            <img
              src={barcodeUrl}
              alt="Barcode Large"
              style={{ maxHeight: '420px', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
            />
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={handleDownloadBarcode}
              className="btn btn-primary"
              style={{ fontSize: 'var(--fs-1)', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span className="material-symbols-outlined text-base">download</span>
              <span>تحميل الملف</span>
            </button>

            <button
              type="button"
              onClick={handleOpenBarcodeTab}
              className="btn btn-ghost"
              style={{ fontSize: 'var(--fs-1)', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span className="material-symbols-outlined text-base">open_in_new</span>
              <span>فتح في نافذة جديدة</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBarcodePreviewOpen(false)}
            className="btn btn-ghost"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
    </Portal>
  )
}
