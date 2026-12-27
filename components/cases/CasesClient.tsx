'use client'
/**
 * قسم الدعاوي — دفتر جلسات: كل دعوى مرتّبة حسب جلستها القادمة.
 * ما فات موعده بلا نتيجة يظهر أولاً حتى لا يضيع موعد التأجيل.
 */
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { Mi } from '@/components/ui/Mi'
import { AnimatedTabs } from '@/components/ui/AnimatedTabs'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { baghdadNow } from '@/lib/push/time'
import {
CASE_STAGES, CASE_STATUS, CASE_TYPES, CLIENT_ROLES, bucketOf, caseMoney, caseTitle, daysBetween, isOpenCase, openSession, pendingAppeal,
type CaseBucket, type LegalCase,
} from '@/lib/cases/model'
import { appealLeft, dayLabel, fmtCurrency, leftLabel, time12 } from './format'
import CaseFormModal from './CaseFormModal'
import CaseDetailsModal from './CaseDetailsModal'

type Filter = 'open' | 'soon' | 'appeal' | 'done'
const BUCKETS: { key: CaseBucket; label: string; tone: string }[] = [
  { key: 'result', label: 'بانتظار تسجيل النتيجة', tone: 'bad' },
  { key: 'today', label: 'جلسات اليوم', tone: 'warn' },
  { key: 'tomorrow', label: 'جلسات غداً', tone: 'work' },
  { key: 'week', label: 'خلال أسبوع', tone: 'neutral' },
  { key: 'later', label: 'لاحقاً', tone: 'neutral' },
  { key: 'none', label: 'بلا جلسة محددة', tone: 'neutral' },
]

export default function CasesClient({ initial, loadError }: { initial: LegalCase[]; loadError?: string | null }) {
  const [cases, setCases] = useState(initial)
  const [filter, setFilter] = useState<Filter>('open')
  const [q, setQ] = useState('')
  const [form, setForm] = useState<{ open: boolean; item: LegalCase | null }>({ open: false, item: null })
  const [openId, setOpenId] = useState<string | null>(null)
  const { can } = usePermissions()
  const canCreate = can('transactions', 'create')
  const today = baghdadNow().date

  // فتح دعوى من إشعار الهاتف: /cases?c=<id>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('c')
    if (id) setOpenId(id)
  }, [])

  const upsert = (c: LegalCase) => setCases(list => (list.some(x => x.id === c.id) ? list.map(x => (x.id === c.id ? c : x)) : [c, ...list]))

  const counts = useMemo(() => {
    const open = cases.filter(isOpenCase)
    return {
      open: open.length,
      soon: open.filter(c => ['result', 'today', 'tomorrow', 'week'].includes(bucketOf(c, today))).length,
      appeal: cases.filter(c => pendingAppeal(c, today)).length,
      done: cases.length - open.length,
    }
  }, [cases, today])

  const groups = useMemo(() => {
    const term = q.trim()
    const list = cases.filter(c => !term || [c.subject, c.case_no, c.court, c.client_name, c.opponent_name, c.opponent_phone, c.job_title, c.company_name, c.assignee_name].some(v => v?.includes(term)))
    if (filter === 'appeal') {
      const items = list.filter(c => pendingAppeal(c, today)).sort((a, b) => a.appeal_deadline!.localeCompare(b.appeal_deadline!))
      return items.length ? [{ key: 'appeal', label: 'مدد طعن سارية', tone: 'warn', items }] : []
    }
    if (filter === 'done') {
      const items = list.filter(c => !isOpenCase(c)).sort((a, b) => (b.decision_date || b.created_at).localeCompare(a.decision_date || a.created_at))
      return items.length ? [{ key: 'done', label: 'محسومة ومغلقة', tone: 'ok', items }] : []
    }
    const when = (c: LegalCase) => { const s = openSession(c); return s ? `${s.session_date}${s.session_time || '99'}` : '9' }
    return BUCKETS
      .filter(b => filter === 'open' || !['later', 'none'].includes(b.key))
      .map(b => ({ ...b, items: list.filter(c => isOpenCase(c) && bucketOf(c, today) === b.key).sort((x, y) => when(x).localeCompare(when(y))) }))
      .filter(b => b.items.length)
  }, [cases, filter, q, today])

  const tabs = [
    { id: 'open' as Filter, label: 'الجارية', count: counts.open },
    { id: 'soon' as Filter, label: 'هذا الأسبوع', count: counts.soon },
    { id: 'appeal' as Filter, label: 'مدد الطعن', count: counts.appeal },
    { id: 'done' as Filter, label: 'المحسومة', count: counts.done },
  ]
  const selected = cases.find(c => c.id === openId) || null
  const addButton = canCreate && (
    <button type="button" className="btn btn-primary" onClick={() => setForm({ open: true, item: null })}><Icon name="plus" /> دعوى جديدة</button>
  )

  return (
    <div className="view">
      <PageHeader icon="gavel" title="الدعاوي" subtitle="دعاوي الموظفين وغيرها: الجلسات والمبالغ والأحكام" actions={addButton} />

      <div className="tk">
        <div className="tk-toolbar">
          <AnimatedTabs tabs={tabs} activeTab={filter} onChange={setFilter} layoutId="cases-filter" />
          <div className="tk-search">
            <Icon name="search" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث باسم الموظف أو الشركة أو رقم الدعوى" aria-label="بحث في الدعاوي" />
          </div>
        </div>

        {loadError ? (
          <div className="tk-late-note" role="alert">{loadError}. حدّث الصفحة، وإذا تكرر الخطأ أبلغ مدير النظام.</div>
        ) : groups.length === 0 ? (
          <div className="tk-empty">
            <div className="tk-empty-ic"><Icon name="gavel" /></div>
            <b>{q ? 'لا نتائج لبحثك' : filter === 'appeal' ? 'لا مدد طعن سارية' : filter === 'done' ? 'لا دعاوي محسومة بعد' : filter === 'soon' ? 'لا جلسات هذا الأسبوع' : 'لا دعاوي بعد'}</b>
            <span>{q ? 'جرّب اسم الموظف أو جزءاً من رقم الدعوى.' : filter === 'open' ? canCreate ? 'اضغط «دعوى جديدة» بالأعلى لإضافة أول دعوى، ويصلك تنبيه قبل كل جلسة.' : 'ستظهر هنا الدعاوي عند إضافتها.' : 'ستظهر هنا تلقائياً عند وجودها.'}</span>
          </div>
        ) : groups.map(g => (
          <section key={g.key} className="tk-group" aria-label={g.label}>
            <h2 className={`tk-group-h tone-${g.tone}`}><i />{g.label}<span className="num">{g.items.length}</span></h2>
            <ul className="tk-list">
              {g.items.map(c => <CaseRow key={c.id} c={c} today={today} onOpen={() => setOpenId(c.id)} />)}
            </ul>
          </section>
        ))}
      </div>

      <CaseFormModal open={form.open} item={form.item} last={cases.find(c => c.case_type === 'labor') || null} onClose={() => setForm({ open: false, item: null })} onSaved={upsert} />
      {selected && !form.open && (
        <CaseDetailsModal key={selected.id} item={selected} today={today} onClose={() => setOpenId(null)} onChange={upsert}
          onEdit={() => setForm({ open: true, item: selected })}
          onDeleted={id => { setCases(list => list.filter(x => x.id !== id)); setOpenId(null) }} />
      )}
    </div>
  )
}

function CaseRow({ c, today, onOpen }: { c: LegalCase; today: string; onOpen: () => void }) {
  const s = isOpenCase(c) ? openSession(c) : null
  const left = s ? daysBetween(today, s.session_date) : null
  const { paid } = caseMoney(c)
  const labor = c.case_type === 'labor'
  const appeal = pendingAppeal(c, today) ? daysBetween(today, c.appeal_deadline!) : null
  return (
    <li className="tk-card">
      <button type="button" className="cs-row" onClick={onOpen}>
        <span className="cs-main">
          <span className="tk-title-t">{caseTitle(c)}</span>
          <span className="cs-parties">
            {labor
              ? <><b>{c.subject}</b> <i>ضد</i> <span>{c.client_name}</span></>
              : <><b>{c.client_name}</b> <small>({CLIENT_ROLES[c.client_role]})</small>{c.opponent_name && <><i>ضد</i> <span>{c.opponent_name}</span></>}</>}
          </span>
          {c.current_state && <span className="cs-state">{c.current_state}</span>}
          {(c.claim_amount != null || paid > 0) && (
            <span className="cs-sums">
              {c.claim_amount != null && <span>المطلوب <b className="num">{fmtCurrency(c.claim_amount)}</b></span>}
              {paid > 0 && <span>المدفوع <b className="num">{fmtCurrency(paid)}</b></span>}
            </span>
          )}
          <span className="tk-meta">
            {c.court && <span className="tk-agency">{c.court}</span>}
            {c.case_no && <span className="tk-chipline num" dir="auto">{c.case_no}</span>}
            <span className="tk-chipline">{CASE_TYPES[c.case_type]} · {CASE_STAGES[c.stage]}</span>
            {c.assignee_name && <span className="tk-chipline"><Mi n="person" /> {c.assignee_name}</span>}
            {c.status !== 'active' && <span className={`tag tag-${CASE_STATUS[c.status].tone === 'neutral' ? 'gray' : CASE_STATUS[c.status].tone}`}>{CASE_STATUS[c.status].label}</span>}
          </span>
        </span>
        {s && left != null && (
          <span className={`cs-when${left < 0 ? ' is-late' : left <= 1 ? ' is-near' : ''}`}>
            <b>{leftLabel(left)}</b>
            <span>{dayLabel(s.session_date)}{s.session_time ? ` · ${time12(s.session_time)}` : ''}</span>
            {s.purpose && <small>{s.purpose}</small>}
          </span>
        )}
        {appeal != null && (
          <span className={`cs-when${appeal <= 3 ? ' is-late' : ' is-near'}`}>
            <b>{appealLeft(appeal)}</b>
            <span>{dayLabel(c.appeal_deadline!)}</span>
          </span>
        )}
      </button>
    </li>
  )
}
