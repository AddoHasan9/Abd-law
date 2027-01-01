'use client'
/** كل الشركات التي تحتاج موافقة بمكان واحد، والأكثر إلحاحاً أولاً */
import { useEffect, useMemo, useRef, useState } from 'react'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { AnimatedTabs } from '@/components/ui/AnimatedTabs'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { baghdadNow } from '@/lib/push/time'
import { STAGE_ORDER, needsAction, stageOf, type ClearanceStage } from '@/lib/clearance/model'
import type { ClearanceRow } from '@/lib/clearance/store'
import ClearanceTrack from './ClearanceTrack'

type Tab = 'now' | 'waiting' | 'unknown' | 'done'
const TAB_OF = (s: ClearanceStage): Tab => (needsAction(s) ? 'now' : s === 'waiting' || s === 'cert' ? 'waiting' : s === 'unknown' ? 'unknown' : 'done')
const EMPTY: Record<Tab, [string, string]> = {
  now: ['ماكو شي مطلوب الآن', 'أول ما تحتاج شركة وصل أو كتاب أو مراجعة، تظهر هنا ويصلك تنبيه.'],
  waiting: ['ماكو شركات بالانتظار', 'الشركات التي طلع كتابها أو لم تصدر شهادتها بعد تظهر هنا.'],
  unknown: ['كل الشركات محدد جوابها', 'عند تأسيس شركة جديدة يسألك النظام: بيها داخلية لو لا؟'],
  done: ['ماكو موافقات مكتملة بعد', 'الشركات التي وصلت موافقتها أو لا تحتاج موافقة تظهر هنا.'],
}

export default function ClearancesClient({ initial, focusId }: { initial: ClearanceRow[]; focusId?: string }) {
  const [rows, setRows] = useState(initial)
  useEffect(() => setRows(initial), [initial])
  const today = baghdadNow().date
  const staged = useMemo(() => rows.map(row => ({ row, stage: stageOf(row.clearance, row.cert_date, today) }))
    .sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage) || (a.row.cert_date || '9').localeCompare(b.row.cert_date || '9')), [rows, today])
  const count = (t: Tab) => staged.filter(x => TAB_OF(x.stage) === t).length

  const focused = staged.find(x => x.row.company_id === focusId)
  const [tab, setTab] = useState<Tab>(() => (focused ? TAB_OF(focused.stage) : (['now', 'unknown', 'waiting', 'done'] as Tab[]).find(t => count(t)) || 'now'))
  const focusRef = useRef<HTMLLIElement>(null)
  useEffect(() => { focusRef.current?.scrollIntoView({ block: 'center' }) }, [])

  const shown = staged.filter(x => TAB_OF(x.stage) === tab)
  return (
    <div className="view">
      <PageHeader icon="shield" title="موافقات الداخلية" subtitle="الوصل، وكتاب الداخلية أو الأمن الوطني، ومراجعة المسجل" />
      <div className="tk">
        <AnimatedTabs<Tab> layoutId="clearance-tabs" activeTab={tab} onChange={setTab} tabs={[
          { id: 'now', label: 'مطلوب الآن', count: count('now') },
          { id: 'waiting', label: 'بالانتظار', count: count('waiting') },
          { id: 'unknown', label: 'ما محدد', count: count('unknown') },
          { id: 'done', label: 'مكتملة', count: count('done') },
        ]} />
        {shown.length === 0 ? (
          <div className="tk-empty"><div className="tk-empty-ic"><Icon name="shield" /></div><b>{EMPTY[tab][0]}</b><span>{EMPTY[tab][1]}</span></div>
        ) : (
          <ul className="cl-list">
            {shown.map(({ row }) => (
              <li key={row.company_id} ref={row.company_id === focusId ? focusRef : undefined} className={`tk-card cl-card${row.company_id === focusId ? ' is-focus' : ''}`}>
                <div className="cl-head"><h2>{row.name}</h2><NudgeButton iconOnly record={{ kind: 'clearance', id: row.company_id }} /></div>
                {row.activity && <p className="cl-act">{row.activity}</p>}
                <ClearanceTrack row={row} files onChange={next => setRows(list => list.map(r => (r.company_id === next.company_id ? next : r)))} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
