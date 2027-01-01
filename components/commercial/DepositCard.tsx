'use client'

/**
 * كارت إطلاق الوديعة: سطر المهلة، ثم المحطات الأربع كل واحدة بسطر وزرها، وموافقة الداخلية مطوية.
 * الضغط على تاريخ محطة مكتملة يفتح تعديل التاريخ والتراجع.
 */
import { useEffect, useState } from 'react'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { Icon } from '@/components/ui/Icon'
import { DoneMark } from '@/components/ui/DoneMark'
import { formatDate, formatMoney } from '@/lib/constants'
import { baghdadNow } from '@/lib/push/time'
import { describe, stageOf } from '@/lib/clearance/model'
import ClearanceTrack from '@/components/clearance/ClearanceTrack'
import type { ClearanceRow } from '@/lib/clearance/store'
import BarcodeUploader from './BarcodeUploader'
import type { DepositStage, Company, Deposit, PenaltyState } from '@/types/database'

type DepositFull = Deposit & { companies: Company | null; deposit_stages: DepositStage[] }

interface Props {
  clearance?: ClearanceRow
  onClearance: (next: ClearanceRow) => void
  dep: DepositFull
  stages: DepositStage[]
  pen: PenaltyState | null
  isFocused: boolean
  isCompleted: boolean
  canRelease: boolean
  loading: boolean
  savingId: string | null
  justDoneId: string | null
  celebrate: boolean
  editingStageId: string | null
  editDate: string
  setEditDate: (v: string) => void
  onEdit: (stage: DepositStage | null) => void
  onToggle: (stage: DepositStage, state: 'done' | 'idle', atDate?: string) => void
  onUpload: (stageId: string, companyId: string, file: File) => Promise<void>
}

/** مدة المهلة الكلية (من تاريخ الشهادة إلى نهاية المهلة) لرسم الحلقة */
function totalDays(company: Company | null, pen: PenaltyState | null) {
  if (!company?.cert_date || !pen) return 1
  const ms = new Date(pen.due).getTime() - new Date(company.cert_date).getTime()
  return Math.max(1, Math.round(ms / 86400000))
}

function urgency(pen: PenaltyState | null, submitted: boolean, completed: boolean) {
  if (completed) return { tone: 'ok', label: 'أُطلقت الوديعة' }
  if (submitted || !pen) return { tone: 'ok', label: 'أُرسلت · لا غرامة' }
  if (pen.daysLeft <= 0) return { tone: 'bad', label: 'متأخرة' }
  if (pen.daysLeft <= 7) return { tone: 'bad', label: 'مهلة حرجة' }
  if (pen.daysLeft <= 21) return { tone: 'warn', label: 'المهلة تقترب' }
  return { tone: 'ok', label: 'المهلة مريحة' }
}

export default function DepositCard(p: Props) {
  const { dep, stages, pen, isCompleted, canRelease, loading } = p
  const company = dep.companies
  const flow = stages.filter(s => s.stage_key !== 'barcode')
  const barcode = stages.find(s => s.stage_key === 'barcode')
  const today = baghdadNow().date
  const stage = p.clearance ? stageOf(p.clearance.clearance, p.clearance.cert_date, today) : 'none'
  const submit = stages.find(s => s.stage_key === 'submit')
  const submitted = submit?.state === 'done'
  const priorDone = flow.length > 0 && flow.every(s => s.state === 'done')
  const barcodeDone = barcode?.state === 'done' || Boolean(company?.barcode_url) || Boolean(barcode?.notes)
  const doneCount = stages.filter(s => s.state === 'done').length
  const isDone = (s: DepositStage) => (s.stage_key === 'barcode' ? barcodeDone : s.state === 'done')

  // المحطة الحالية = أول محطة غير مكتملة بالترتيب
  const cur = isCompleted ? -1 : stages.findIndex(s => !isDone(s))

  const u = urgency(pen, submitted, isCompleted)
  const total = totalDays(company, pen)
  const left = pen ? Math.max(pen.daysLeft, 0) : 0
  const R = 24, C = 2 * Math.PI * R
  const ratio = isCompleted || submitted || !pen ? 1 : Math.min(1, left / total)

  // قصاصات الاحتفال عند إطلاق الوديعة
  const [bits, setBits] = useState<{ x: number; y: number; r: number; c: number; d: number }[]>([])
  useEffect(() => {
    if (!p.celebrate) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setBits(Array.from({ length: 34 }, (_, k) => {
      const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 140
      return { x: Math.cos(a) * d, y: Math.sin(a) * d - 40, r: Math.random() * 720 - 360, c: k % 4, d: Math.random() * 0.08 }
    }))
    const t = setTimeout(() => setBits([]), 1400)
    return () => clearTimeout(t)
  }, [p.celebrate])

  /** تعديل تاريخ محطة مكتملة، أو التراجع عنها */
  const editRow = (stage: DepositStage) => (
    <div className="dpc-edit">
      <input type="date" className="input num" value={p.editDate} onChange={e => p.setEditDate(e.target.value)} aria-label="تاريخ الإكمال" />
      <button type="button" className="dpc-btn is-main" disabled={loading} onClick={() => p.onToggle(stage, 'done', p.editDate)}>حفظ</button>
      <button type="button" className="dpc-btn" disabled={loading} onClick={() => p.onToggle(stage, 'idle')}>تراجع</button>
      <button type="button" className="dpc-btn" onClick={() => p.onEdit(null)}>إلغاء</button>
    </div>
  )

  const action = (stage: DepositStage, done: boolean, isCur: boolean) => {
    if (done) return canRelease
      ? <button type="button" className="dpc-date num" disabled={loading} aria-label={`${stage.label}: تعديل التاريخ أو التراجع`} onClick={() => p.onEdit(p.editingStageId === stage.id ? null : stage)}>{formatDate(stage.at_date)}<Icon name="chev" /></button>
      : <span className="dpc-note num">{formatDate(stage.at_date)}</span>
    if (!canRelease) return <span className="dpc-note">{isCur ? 'قيد المتابعة' : ''}</span>
    if (stage.stage_key === 'submit' && pen?.canSubmitYet === false) return <span className="dpc-note num"><Icon name="lock" />بعد {pen.daysUntilSubmitAllowed} يوم</span>
    const saving = p.savingId === stage.id
    return <button type="button" className={`dpc-btn${isCur ? ' is-main' : ''}`} disabled={loading} onClick={() => p.onToggle(stage, 'done')}>{saving ? 'حفظ…' : 'إكمال'}</button>
  }

  return (
    <div className={`card dpc dpc--${u.tone}${p.isFocused ? ' dpc--focus' : ''}`}>
      <header className="dpc-head">
        <div className={`dpc-ring${u.tone === 'bad' && !submitted && !isCompleted ? ' is-hot' : ''}`}>
          {isCompleted || submitted || !pen ? <DoneMark /> : (
            <>
              <svg viewBox="0 0 54 54" aria-hidden>
                <circle className="bg" cx="27" cy="27" r={R} />
                <circle className="fg" cx="27" cy="27" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} />
              </svg>
              <b className="num">{pen.daysLeft > 0 ? pen.daysLeft : pen.daysLate}</b>
            </>
          )}
        </div>
        <div className="dpc-title">
          <b title={company?.name ?? '—'}>{company?.name ?? '—'}</b>
          <small>
            <span className="dpc-u">{isCompleted || submitted || !pen ? u.label : pen.daysLeft > 0 ? `باقي ${pen.daysLeft} يوم` : `متأخرة ${pen.daysLate} يوم`}</span>
            {!isCompleted && !submitted && pen && <span className="num">المهلة {formatDate(pen.due)}</span>}
            {!isCompleted && !submitted && pen && pen.amount > 0 && <span className="num dpc-u">الغرامة {formatMoney(pen.amount)}{pen.capped ? ' (السقف)' : ''}</span>}
          </small>
        </div>
        {company && <NudgeButton iconOnly record={{ kind: 'deposit', id: company.id }} />}
      </header>

      <ol className="dpc-steps" aria-label={`محطات الإطلاق: ${doneCount} من ${stages.length}`}>
        {stages.map((stage, i) => {
          const done = isDone(stage), isCur = i === cur, isBarcode = stage.stage_key === 'barcode'
          return (
            <li key={stage.id} className={`${done ? 'is-done' : isCur ? 'is-cur' : ''}${p.justDoneId === stage.id ? ' is-just' : ''}`}>
              <i className="dpc-mark" aria-hidden>{done ? <DoneMark delay={i * 70} /> : i + 1}</i>
              <b>{stage.label}</b>
              {!isBarcode ? action(stage, done, isCur) : !done && !priorDone && <span className="dpc-note"><Icon name="lock" />آخر خطوة</span>}
              {!isBarcode && done && p.editingStageId === stage.id && editRow(stage)}
              {isBarcode && company && (done || priorDone) && (
                <div className="dpc-file">
                  <BarcodeUploader
                    stageId={stage.id}
                    companyId={company.id}
                    stored={barcodeDone}
                    initialBarcodeUrl={stage.notes || company.barcode_url || null}
                    disabled={!canRelease || loading}
                    onUpload={p.onUpload}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {p.clearance && stage !== 'none' && (
        <details className="dpc-more">
          <summary><Icon name="shield" /><span>{describe(p.clearance.clearance, stage, today).title}</span><Icon name="chev" /></summary>
          <ClearanceTrack row={p.clearance} onChange={p.onClearance} />
        </details>
      )}

      {isCompleted && <a className="dpc-link" href="/commercial/companies-registry">فتح سجل الشركات</a>}

      {bits.length > 0 && (
        <div className="dpc-confetti" aria-hidden>
          {bits.map((b, k) => (
            <i key={k} className={`c${b.c}`} style={{
              ['--x' as string]: `${b.x}px`, ['--y' as string]: `${b.y}px`, ['--r' as string]: `${b.r}deg`, animationDelay: `${b.d}s`,
            }} />
          ))}
        </div>
      )}
    </div>
  )
}
