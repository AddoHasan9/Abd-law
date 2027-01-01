'use client'
/** مسار الموافقة لشركة واحدة: أين وصلت، والخطوة المطلوبة الآن بزر واحد */
import { useState } from 'react'
import { toast } from 'sonner'
import { Mi } from '@/components/ui/Mi'
import { DoneMark } from '@/components/ui/DoneMark'
import { AttachmentField } from '@/components/ui/AttachmentField'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import { formatDate } from '@/lib/constants'
import { baghdadNow } from '@/lib/push/time'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { daysBetween } from '@/lib/cases/model'
import { WAIT_MAX, WAIT_MIN, activityHint, describe, stageOf } from '@/lib/clearance/model'
import type { ClearanceRow } from '@/lib/clearance/store'
import { recheckClearanceAction, setClearanceRequiredAction, setClearanceStepAction, type ClearanceStep } from '@/app/(app)/commercial/clearances/actions'
import ClearanceQuestion, { type ClearanceAnswer } from './ClearanceQuestion'

type Result = Awaited<ReturnType<typeof recheckClearanceAction>>

export default function ClearanceTrack({ row, onChange, files = false }: { row: ClearanceRow; onChange?: (r: ClearanceRow) => void; files?: boolean }) {
  const { can } = usePermissions()
  const canEdit = can('companies', 'edit')
  const today = baghdadNow().date
  const c = row.clearance
  const stage = stageOf(c, row.cert_date, today)
  const info = describe(c, stage, today)
  const [date, setDate] = useState(today)
  const [letterNo, setLetterNo] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [answer, setAnswer] = useState<ClearanceAnswer>({ required: c?.required ?? null, authority: c?.authority ?? null })

  const run = async (p: Promise<Result>, ok: string) => {
    setBusy(true)
    const r = await runAction(p, 'موافقات الداخلية')
    setBusy(false)
    if (!r?.success) return false
    onChange?.(r.data)
    toast.success(ok)
    setDate(today)
    return true
  }
  const save = (step: ClearanceStep, ok: string) => run(setClearanceStepAction(row.company_id, step, date, letterNo), ok)
  const undo = async (step: ClearanceStep, name: string) => {
    if (await confirmAction({ title: `التراجع عن ${name}`, message: 'يُلغى تاريخ هذه الخطوة وما بعدها، ويرجع التذكير بها.', tone: 'warn', confirmText: 'تراجع' })) void run(setClearanceStepAction(row.company_id, step, null), 'تم التراجع')
  }
  const saveAnswer = async () => {
    if (answer.required === null) return
    if (await run(setClearanceRequiredAction(row.company_id, answer.required, answer.authority), answer.required ? 'سُجّلت: بيها داخلية' : 'سُجّلت: ما تحتاج موافقة')) setEditing(false)
  }

  if (stage === 'unknown' || editing) {
    return (
      <div className="cl-track">
        <ClearanceQuestion value={answer} onChange={setAnswer} hint={activityHint(row.activity, row.name)} disabled={!canEdit || busy} />
        {canEdit && (
          <div className="cl-actions">
            <button type="button" className="btn btn-primary" disabled={busy || answer.required === null} onClick={saveAnswer}>{busy ? 'جارٍ الحفظ…' : 'حفظ الجواب'}</button>
            {editing && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setEditing(false)}>إلغاء</button>}
          </div>
        )}
      </div>
    )
  }

  const editAnswer = canEdit && <button type="button" className="cl-link" onClick={() => { setAnswer({ required: c!.required, authority: c!.authority }); setEditing(true) }}>تعديل</button>
  if (stage === 'none') return <div className="cl-none"><Mi n="check" /> {info.title} {editAnswer}</div>

  const steps: { key: ClearanceStep | 'cert'; label: string; date: string | null }[] = [
    { key: 'cert', label: 'الشهادة', date: row.cert_date },
    { key: 'receipt', label: 'وصل الأدلة', date: c!.receipt_date },
    { key: 'letter', label: 'الكتاب', date: c!.letter_date },
    { key: 'approved', label: 'الموافقة', date: c!.approved_date },
  ]
  const current = steps.findIndex(s => !s.date)
  const waited = c!.letter_date ? daysBetween(c!.letter_date, today) : 0
  const waiting = stage === 'waiting' || stage === 'check' || stage === 'late'
  const last = [...steps].reverse().find(s => s.date && s.key !== 'cert') as { key: ClearanceStep; label: string } | undefined

  return (
    <div className={`cl-track tone-${info.tone}`}>
      <div className="cl-now">
        <span className="cl-shield" aria-hidden><Mi n={stage === 'approved' ? 'verified_user' : 'shield'} /></span>
        <div><b>{info.title}</b><p>{info.text}</p></div>
        {editAnswer}
      </div>

      <ol className="cl-steps">
        {steps.map((s, i) => (
          <li key={s.key} className={s.date ? 'is-done' : i === current ? 'is-now' : ''}>
            <i aria-hidden>{s.date ? <DoneMark delay={i * 80} /> : i + 1}</i>
            <b>{s.label}</b>
            <span className="num">{s.date ? <><em>{formatDate(s.date).slice(0, 5)}</em>{formatDate(s.date).slice(5)}</> : i === current ? 'الآن' : ''}</span>
          </li>
        ))}
      </ol>

      {waiting && (
        <div className="cl-wait" role="img" aria-label={`مضى ${waited} من ${WAIT_MAX} يوماً`}>
          <div className="cl-bar"><span style={{ width: `${Math.min(100, (waited / WAIT_MAX) * 100)}%` }} /><em style={{ insetInlineStart: `${(WAIT_MIN / WAIT_MAX) * 100}%` }} /></div>
          <div className="cl-wait-l"><span className="num">اليوم {waited}</span><span className="num">{WAIT_MIN} يوم: راجع</span><span className="num">{WAIT_MAX} يوم</span></div>
        </div>
      )}
      {c!.last_check && waiting && <p className="cl-note">آخر مراجعة للمسجل: <span className="num">{formatDate(c!.last_check)}</span></p>}

      {canEdit && stage !== 'approved' && stage !== 'cert' && (
        <div className="cl-form">
          <label className="cl-date">
            <span>{stage === 'receipt' ? 'تاريخ الوصل' : stage === 'letter' ? 'تاريخ الكتاب' : 'تاريخ الموافقة'}</span>
            <input type="date" className="input num" max={today} value={date} onChange={e => setDate(e.target.value)} />
          </label>
          {stage === 'letter' && (
            <label className="cl-date"><span>رقم الكتاب</span><input className="input num" maxLength={100} value={letterNo} onChange={e => setLetterNo(e.target.value)} /></label>
          )}
          <div className="cl-actions">
            {stage === 'receipt' && <button type="button" className="btn btn-primary" disabled={busy || !date} onClick={() => save('receipt', 'سُجّل الوصل. الخطوة التالية: الكتاب')}>عملت الوصل</button>}
            {stage === 'letter' && <button type="button" className="btn btn-primary" disabled={busy || !date} onClick={() => save('letter', `سُجّل الكتاب. أذكّرك بعد ${WAIT_MIN} يوماً`)}>صدر الكتاب</button>}
            {waiting && <button type="button" className="btn btn-primary" disabled={busy || !date} onClick={() => save('approved', 'وصلت الموافقة، وتكدر تصدّق الأوراق')}>وصلت الموافقة</button>}
            {(stage === 'check' || stage === 'late') && <button type="button" className="btn btn-ghost" disabled={busy || c!.last_check === today} onClick={() => run(recheckClearanceAction(row.company_id), 'سُجّلت المراجعة. أذكّرك بعد 3 أيام')}>راجعت وما وصلت</button>}
          </div>
        </div>
      )}
      {files && c!.required && (
        <details className="cl-files">
          <summary>مرفقات الوصل والكتاب</summary>
          <AttachmentField entity="clearance_receipt" entityId={row.company_id} label="وصل الأدلة الجنائية" />
          <AttachmentField entity="clearance_letter" entityId={row.company_id} label="كتاب المسجل إلى الجهة" />
        </details>
      )}
      {canEdit && last && <button type="button" className="cl-link" disabled={busy} onClick={() => undo(last.key, last.label)}>تراجع عن «{last.label}»</button>}
    </div>
  )
}
