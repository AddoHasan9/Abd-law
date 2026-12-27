'use client'
/**
 * التنبيه المتحرك «هاي الشركة بيها داخلية».
 * يظهر باللحظات التي تُنسى فيها الخطوة: بعد التأسيس، وعند صدور الشهادة، وعند إطلاق الوديعة، وقبل تصديق الأوراق.
 */
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { getClearanceAction } from '@/app/(app)/commercial/clearances/actions'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { baghdadNow } from '@/lib/push/time'
import { WAIT_MAX, WAIT_MIN, authorityLabel, stageOf } from '@/lib/clearance/model'
import type { ClearanceRow } from '@/lib/clearance/store'
import ClearanceTrack from './ClearanceTrack'

type Pending = { row: ClearanceRow; proceed?: string; resolve: (go: boolean) => void }
let current: Pending | null = null
const listeners = new Set<() => void>()
const set = (p: Pending | null) => { current = p; listeners.forEach(l => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

/** يعرض التنبيه. مع proceed يصير سؤالاً («كمّل على كل حال») ويعيد جواب المستخدم */
export function showClearance(row: ClearanceRow, proceed?: string): Promise<boolean> {
  current?.resolve(false)
  return new Promise(resolve => set({ row, proceed, resolve }))
}

/** يفحص الشركة، وينبّه إذا بيها داخلية ما اكتملت (أو لم يُحدَّد الجواب). يعيد false فقط إذا رجع المستخدم */
export async function checkClearance(companyId: string, proceed?: string): Promise<boolean> {
  const row = await getClearanceAction(companyId).catch(() => null)
  if (!row) return true
  const stage = stageOf(row.clearance, row.cert_date, baghdadNow().date)
  if (stage === 'none' || stage === 'approved') return true
  if (stage === 'unknown' && row.released) return true // شركة قديمة أُطلقت وديعتها ولم يُسجَّل لها شيء
  return showClearance(row, proceed)
}

export function ClearanceHost() {
  const p = useSyncExternalStore(subscribe, () => current, () => null)
  return p ? createPortal(<AlertDialog key={p.row.company_id} p={p} />, document.body) : null
}

function AlertDialog({ p }: { p: Pending }) {
  const { row, proceed } = p
  const close = (go: boolean) => { p.resolve(go); set(null) }
  useModalBodyLock(true, () => close(false))
  const unknown = !row.clearance
  const update = (next: ClearanceRow) => {
    // «لا تحتاج» أو وصلت الموافقة: انتهى سبب التنبيه
    if (next.clearance && (!next.clearance.required || next.clearance.approved_date)) return close(true)
    set({ ...p, row: next })
  }
  return (
    <div className="cl-alert" role="alertdialog" aria-modal="true" aria-labelledby="cl-alert-t">
      <div className="cl-alert-veil" onClick={() => close(false)} aria-hidden="true" />
      <div className="cl-alert-card">
        <div className="cl-anim" aria-hidden="true">
          <i /><i /><i />
          <svg viewBox="0 0 24 24"><path className="s" d="M12 2.5 4.5 5.5v6c0 5 3.2 8.6 7.5 10 4.3-1.4 7.5-5 7.5-10v-6z" /><path className="m" d="M12 7.8v5" /><path className="m d" d="M12 16v.01" /></svg>
        </div>
        <h2 id="cl-alert-t">{unknown ? 'هاي الشركة بيها داخلية؟' : 'انتبه، هاي الشركة بيها داخلية'}</h2>
        <p className="cl-alert-co">{row.name}</p>
        {!unknown && <p className="cl-alert-sub">بدون موافقة {authorityLabel(row.clearance)} ما تكدر تصدّق الأوراق، والموافقة تأخذ {WAIT_MIN} إلى {WAIT_MAX} يوماً.</p>}
        <ClearanceTrack row={row} onChange={update} />
        <div className="cl-alert-foot">
          {proceed && <button type="button" className="btn btn-ghost" onClick={() => close(true)}>{proceed}</button>}
          <button type="button" className={`btn ${proceed ? 'btn-primary' : 'btn-ghost'}`} autoFocus onClick={() => close(false)}>{proceed ? 'رجوع' : 'فهمت'}</button>
        </div>
      </div>
    </div>
  )
}
