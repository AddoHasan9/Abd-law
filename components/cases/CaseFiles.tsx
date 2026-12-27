'use client'
/** ملفات الدعوى: رفع وفتح وحذف */
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { Mi } from '@/components/ui/Mi'
import { imageToBlob, openDataUrl } from '@/components/ui/AttachmentField'
import { confirmAction, runAction, showError } from '@/components/ui/ConfirmDialog'
import { deleteCaseFileAction, getCaseFileAction, listCaseFilesAction, uploadCaseFileAction, type CaseFile } from '@/app/(app)/cases/files'
import { fullDate } from './format'

const WHERE = 'الدعاوي · الملفات'

export default function CaseFiles({ caseId, canEdit }: { caseId: string; canEdit: boolean }) {
  const [files, setFiles] = useState<CaseFile[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let alive = true
    listCaseFilesAction(caseId).then(f => { if (alive) setFiles(f) }).catch(() => null)
    return () => { alive = false }
  }, [caseId])

  const upload = async (list: FileList | null) => {
    for (const f of Array.from(list || [])) {
      setBusy(`جارٍ رفع ${f.name}…`)
      try {
        const isImage = f.type.startsWith('image/')
        const r = await runAction(uploadCaseFileAction(caseId, f.name, isImage ? await imageToBlob(f) : f), WHERE)
        if (!r?.success) break
        if (r.data) setFiles(x => [r.data!, ...x])
        toast.success('رُفع الملف')
      } catch (e) {
        void showError(e instanceof Error ? e.message : 'تعذر تجهيز الملف', WHERE)
        break
      }
    }
    setBusy(null)
    if (input.current) input.current.value = ''
  }
  const open = async (f: CaseFile) => {
    setBusy(`جارٍ فتح ${f.file_name}…`)
    const url = await getCaseFileAction(f.id).catch(() => null)
    setBusy(null)
    if (url) openDataUrl(url)
    else void showError('تعذر فتح الملف. حاول مجدداً', WHERE)
  }
  const remove = async (f: CaseFile) => {
    if (!(await confirmAction({ title: 'حذف الملف', message: `سيُحذف «${f.file_name}» نهائياً.`, tone: 'danger' }))) return
    const r = await runAction(deleteCaseFileAction(f.id), WHERE)
    if (r?.success) setFiles(x => x.filter(y => y.id !== f.id))
  }

  return (
    <section>
      <div className="cs-sec-h">
        <h4>الملفات <span className="num">({files.length})</span></h4>
        {canEdit && <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => input.current?.click()}><Icon name="plus" /> ملف</button>}
        <input ref={input} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => upload(e.target.files)} aria-label="اختيار ملفات الدعوى" />
      </div>
      {busy && <p className="tk-hint" role="status">{busy}</p>}
      {!files.length && !busy && <p className="tk-hint">لوائح أو قرارات أو تبليغات: صور أو PDF حتى 4 ميغابايت.</p>}
      <ul className="cs-files">
        {files.map(f => (
          <li key={f.id}>
            <button type="button" className="cs-file" disabled={!!busy} onClick={() => open(f)}>
              <Mi n={f.mime_type === 'application/pdf' ? 'picture_as_pdf' : 'image'} />
              <span><b>{f.file_name}</b><small className="num">{fullDate(f.created_at.slice(0, 10))} · {Math.max(1, Math.round(f.size_bytes / 1024))} ك.ب</small></span>
            </button>
            {canEdit && <button type="button" className="icon-btn" aria-label={`حذف ${f.file_name}`} disabled={!!busy} onClick={() => remove(f)}><Mi n="delete" /></button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
