'use client'

import { getCompanyBarcodeAction } from '@/app/(app)/commercial/deposits/actions'
import { useState, useRef, useEffect, DragEvent, ChangeEvent } from 'react'
import { showError } from '@/components/ui/ConfirmDialog'
import { createPortal } from 'react-dom'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { Icon } from '@/components/ui/Icon'

interface Props {
  stageId: string
  companyId: string
  initialBarcodeUrl?: string | null
  onUpload: (stageId: string, companyId: string, file: File) => Promise<void>
  disabled?: boolean
  /** يوجد ملف محفوظ لم يُجلب مع القائمة (حجمه كبير): يُحمَّل عند الطلب */
  stored?: boolean
}

export default function BarcodeUploader({
  stageId,
  companyId,
  initialBarcodeUrl,
  onUpload,
  disabled = false,
  stored = false,
}: Props) {
  const [fetching, setFetching] = useState(false)
  const [fileUrl, setFileUrl] = useState<string | null>(initialBarcodeUrl || null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useModalBodyLock(lightboxOpen, () => setLightboxOpen(false))

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (initialBarcodeUrl) {
      setFileUrl(initialBarcodeUrl)
    }
  }, [initialBarcodeUrl])

  const isPdf = Boolean(
    fileUrl && (fileUrl.startsWith('data:application/pdf') || fileUrl.toLowerCase().endsWith('.pdf') || fileUrl.includes('application/pdf'))
  )

  const processFile = async (file: File) => {
    const isImage = file.type.startsWith('image/')
    const isPdfFile = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')

    if (!isImage && !isPdfFile) {
      void showError('يرجى اختيار ملف صورة أو مستند PDF صالح (PNG, JPG, WebP, PDF)', 'رفع الباركود')
      return
    }

    setIsUploading(true)
    setUploadProgress(20)

    const timer1 = setTimeout(() => setUploadProgress(55), 200)
    const timer2 = setTimeout(() => setUploadProgress(85), 450)

    try {
      await onUpload(stageId, companyId, file)
      setUploadProgress(100)

      const reader = new FileReader()
      reader.onload = e => {
        setFileUrl(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    } catch (e) {
      console.error('Barcode/Document upload failed:', e)
    } finally {
      clearTimeout(timer1)
      clearTimeout(timer2)
      setTimeout(() => {
        setIsUploading(false)
        setUploadProgress(0)
      }, 500)
    }
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!disabled && !isUploading) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (disabled || isUploading) return

    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  const handleDownloadFile = () => {
    if (!fileUrl) return
    const a = document.createElement('a')
    a.href = fileUrl
    a.download = isPdf ? `deposit_document_${companyId}.pdf` : `company_barcode_${companyId}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const handleOpenInNewTab = () => {
    if (!fileUrl) return
    if (fileUrl.startsWith('data:')) {
      const win = window.open()
      if (win) {
        if (isPdf) {
          win.document.write(`
            <html>
              <head><title>معاينة مستند الوديعة PDF</title></head>
              <body style="margin:0;padding:0;background:#1e293b;">
                <iframe src="${fileUrl}" frameborder="0" style="border:0; width:100%; height:100vh;" allowfullscreen></iframe>
              </body>
            </html>
          `)
        } else {
          win.document.write(`
            <html>
              <head><title>معاينة باركود الشركة</title></head>
              <body style="margin:0;padding:48px;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;">
                <img src="${fileUrl}" style="max-width:90%;max-height:90vh;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,0.5);" />
              </body>
            </html>
          `)
        }
      }
    } else {
      window.open(fileUrl, '_blank')
    }
  }

  return (
    <div className="w-full">
      {/* Hidden File Input (Accepts Images and PDF) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        style={{ display: 'none' }}
        disabled={disabled || isUploading}
        onChange={handleFileChange}
      />

      {/* STATE 1: Uploading Animation */}
      {isUploading ? (
        <div
          style={{
            position: 'relative',
            padding: '16px 12px',
            background: 'var(--accent-soft)',
            border: '1.5px dashed color-mix(in srgb, var(--text-3) 50%, transparent)',
            borderRadius: 'var(--r-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            overflow: 'hidden',
          }}
        >
          {/* Laser Scan Beam */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '2px',
              background: 'linear-gradient(90deg, transparent, var(--accent), var(--accent-fill), transparent)',
              boxShadow: '0 0 8px var(--text-2)',
              animation: 'laserScanCompact 1.2s ease-in-out infinite alternate',
            }}
          />

          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--r-sm)',
              background: 'var(--tile)',
              color: 'var(--on-tile)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <span className="material-symbols-outlined text-xl animate-spin">sync</span>
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--text)' }}>
                جاري معالجة وثيقة / باركود الوديعة...
              </span>
              <span style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--accent)' }} className="num">
                {uploadProgress}%
              </span>
            </div>

            <div
              style={{
                width: '100%',
                height: '4px',
                background: 'var(--surface-3)',
                borderRadius: 'var(--r-full)',
                overflow: 'hidden',
                marginTop: '8px',
              }}
            >
              <div
                style={{
                  width: `${uploadProgress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--accent), var(--accent-fill))',
                  transition: 'width 0.25s ease',
                  borderRadius: 'var(--r-full)',
                }}
              />
            </div>
          </div>
        </div>
      ) : stored && !fileUrl ? (
        <button
          type="button"
          className="btn btn-ghost w-full"
          disabled={fetching}
          onClick={async () => {
            setFetching(true)
            const url = await getCompanyBarcodeAction(companyId).catch(() => null)
            setFetching(false)
            if (url) setFileUrl(url)
            else void showError('تعذّر تحميل الملف المحفوظ. حاول مجدداً', 'الباركود')
          }}
        >
          <span className="material-symbols-outlined text-xl" aria-hidden>qr_code_2</span>
          {fetching ? 'جارٍ التحميل…' : 'عرض الملف المحفوظ'}
        </button>
      ) : fileUrl ? (
        /* STATE 2: Completed / Uploaded Preview */
        <div
          style={{
            background: 'linear-gradient(135deg, color-mix(in srgb, var(--ok-fill) 8%, transparent) 0%, var(--surface) 100%)',
            border: '1px solid color-mix(in srgb, var(--ok-fill) 30%, transparent)',
            borderRadius: 'var(--r-sm)',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Thumbnail or PDF Badge */}
            {isPdf ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: 'var(--r-sm)',
                  background: 'color-mix(in srgb, var(--bad-fill) 12%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--bad-fill) 30%, transparent)',
                  color: 'var(--bad)',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                title="اضغط لمعاينة وتنزيل ملف PDF"
              >
                <span className="material-symbols-outlined text-xl">picture_as_pdf</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                style={{
                  position: 'relative',
                  cursor: 'pointer',
                  borderRadius: 'var(--r-sm)',
                  overflow: 'hidden',
                  border: '1px solid color-mix(in srgb, var(--ok-fill) 40%, transparent)',
                  background: 'var(--surface)',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '40px',
                  height: '34px',
                  flexShrink: 0,
                }}
                className="hover:scale-105 group transition-transform"
                title="اضغط لتكبير ومعاينة الباركود"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={fileUrl}
                  alt="Barcode"
                  style={{
                    maxHeight: '30px',
                    maxWidth: '36px',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </button>
            )}

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span className="material-symbols-outlined text-[var(--ok)] text-base">verified</span>
                <span style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--ok)' }}>
                  {isPdf ? 'مستند PDF الوديعة معتمد' : 'باركود / QR الشركة معتمد'}
                </span>
              </div>
              <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                {isPdf ? 'ملف PDF إلكتروني رسمي' : 'أُغلقت المحطة الرابعة'}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="btn btn-ghost"
              style={{ fontSize: 'var(--fs-1)', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text)' }}
              title="معاينة وتكبير المستند"
            >
              <span className="material-symbols-outlined text-sm">
                {isPdf ? 'visibility' : 'fullscreen'}
              </span>
              <span>معاينة</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadFile}
              className="btn btn-ghost"
              style={{ fontSize: 'var(--fs-1)', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--ok)' }}
              title="تحميل الملف إلى جهازك"
            >
              <span className="material-symbols-outlined text-sm">download</span>
              <span>تحميل</span>
            </button>

            {!disabled && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn btn-ghost"
                style={{ fontSize: 'var(--fs-1)', padding: '4px 8px', color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '4px' }}
                title="تحديث أو استبدال الملف"
              >
                <span className="material-symbols-outlined text-sm">sync</span>
                <span>تغيير</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* STATE 3: Compact Drag & Drop Ready */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => {
            if (!disabled && !isUploading) {
              fileInputRef.current?.click()
            }
          }}
          style={{
            cursor: disabled ? 'not-allowed' : 'pointer',
            padding: '12px 16px',
            borderRadius: 'var(--r-sm)',
            background: isDragging
              ? 'color-mix(in srgb, var(--text-3) 12%, transparent)'
              : 'var(--surface)',
            border: isDragging
              ? '1.5px dashed var(--accent)'
              : '1.5px dashed var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            transition: 'all 0.2s ease',
          }}
          className="hover:border-[var(--accent)] transition-all group"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: 'var(--r-sm)',
                background: isDragging ? 'var(--accent)' : 'var(--accent-soft)',
                color: isDragging ? 'var(--on-fill)' : 'var(--accent)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <span className="material-symbols-outlined text-xl">cloud_upload</span>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 'var(--fs-1)', fontWeight: 500, color: 'var(--text)' }}>
                {isDragging ? 'أفلت الملف هنا' : 'رفع الباركود أو مستند الوديعة (صورة أو PDF)'}
              </div>
              <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                المحطة 4 · يدعم PDF, PNG, JPG
              </div>
            </div>
          </div>

          <span
            style={{
              fontSize: 'var(--fs-1)',
              fontWeight: 500,
              color: 'var(--accent)',
              background: 'var(--surface-2)',
              padding: '4px 12px',
              borderRadius: 'var(--r-xs)',
              border: '1px solid var(--line-soft)',
              whiteSpace: 'nowrap',
            }}
          >
            اختر ملفاً
          </span>
        </div>
      )}

      {/* Lightbox Modal for Zoom Image / PDF View with createPortal */}
      {lightboxOpen && fileUrl && mounted && createPortal(
        <div
          id="modal-root"
          className="on"
          style={{ position: 'fixed', inset: 0, zIndex: 999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <div
            className="modal-veil"
            onClick={() => setLightboxOpen(false)}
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
              maxWidth: isPdf ? '880px' : '620px',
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
                  {isPdf ? 'picture_as_pdf' : 'qr_code_2'}
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700, color: 'var(--text)' }}>
                    {isPdf ? 'معاينة مستند PDF الوديعة' : 'معاينة باركود / QR الشركة الرسمي'}
                  </h3>
                  <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
                    المحطة الرابعة لإطلاق الوديعة المصرفية
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="icon-btn"
                aria-label="إغلاق"
              >
                <Icon name="x" />
              </button>
            </div>

            <div
              style={{
                background: isPdf ? 'var(--surface-2)' : 'var(--surface)',
                padding: isPdf ? 0 : '16px',
                borderRadius: 'var(--r-sm)',
                display: 'grid',
                placeItems: 'center',
                overflow: 'auto',
                maxHeight: '62vh',
                border: '1px solid var(--line-soft)',
              }}
            >
              {isPdf ? (
                <iframe
                  src={fileUrl}
                  style={{ width: '100%', height: '520px', borderRadius: 'var(--r-sm)', border: 'none' }}
                  title="PDF Viewer"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={fileUrl}
                  alt="Barcode Large"
                  style={{ maxHeight: '420px', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
                />
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleDownloadFile}
                  className="btn btn-primary"
                  style={{ fontSize: 'var(--fs-1)', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <span className="material-symbols-outlined text-base">download</span>
                  <span>تحميل الملف</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenInNewTab}
                  className="btn btn-ghost"
                  style={{ fontSize: 'var(--fs-1)', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <span className="material-symbols-outlined text-base">open_in_new</span>
                  <span>فتح في نافذة جديدة</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="btn btn-ghost"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Keyframe animation */}
      <style jsx global>{`
        @keyframes laserScanCompact {
          0% {
            top: 0%;
            opacity: 0.8;
          }
          100% {
            top: 100%;
            opacity: 0.8;
          }
        }
      `}</style>
    </div>
  )
}
