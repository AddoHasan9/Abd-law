'use client'
/** «مساحتي»: شغل المستخدم نفسه أولاً. نظرة المكتب تظهر للوالد ومدير النظام فقط */
import Link from 'next/link'
import PushCard from '@/components/dashboard/PushCard'
import { usePush } from '@/lib/push/usePush'
import { Mi } from '@/components/ui/Mi'
import { dayLabel, leftLabel, time12 } from '@/components/cases/format'
import { daysBetween } from '@/lib/cases/model'
import type { MyCase, MySpace as Space, MyTask } from '@/lib/data/my-space'
import type { SentNotice } from '@/lib/notices/model'
import type { NotificationItem } from '@/types/database'
import MyNotices from './MyNotices'

interface Props { space: Space; received: NotificationItem[]; sent: SentNotice[]; officeFirst: boolean }

const late = (n: number | null) => n !== null && n < 0
function When({ date, time, today }: { date: string | null; time?: string | null; today: string }) {
  if (!date) return <span className="me-when">بلا موعد</span>
  const left = daysBetween(today, date)
  return <span className={`me-when${late(left) ? ' is-late' : left === 0 ? ' is-today' : ''}`}><b>{leftLabel(left)}</b><small>{dayLabel(date)}{time ? ` · ${time12(time)}` : ''}</small></span>
}

const TaskRow = ({ t, today }: { t: MyTask; today: string }) => (
  <Link href={`/tasks?t=${t.id}`} className="me-row">
    <span className="me-main"><b>{t.priority === 'urgent' && <i className="me-urgent">عاجلة</i>}{t.title}</b><small>{t.is_private && <><Mi n="lock" /> خاصة بك · </>}{t.agency || 'مهمة عامة'}</small></span>
    <When date={t.task_date} time={t.task_time} today={today} />
  </Link>
)
const CaseRow = ({ c, today }: { c: MyCase; today: string }) => (
  <Link href={`/cases?c=${c.id}`} className="me-row">
    <span className="me-main"><b>{c.title}</b><small>{[c.who, c.court || 'المحكمة غير محددة'].filter(Boolean).join(' · ')}</small></span>
    {c.next ? <When date={c.next} time={c.time} today={today} /> : <span className="me-when">لا جلسة محددة</span>}
  </Link>
)

function Card({ title, count, href, more = 'الكل', empty, children, className = '' }: { title: string; count: number; href?: string; more?: string; empty: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bx-card ${className}`} aria-label={title}>
      <div className="bx-card-head"><h2>{title}{count > 0 && <span className="me-count num">{count}</span>}</h2>{href && <Link href={href} className="bx-link">{more}</Link>}</div>
      {count === 0 ? <div className="bx-empty">{empty}</div> : <div className="me-rows">{children}</div>}
    </section>
  )
}

const SHOWN = 6

export default function MySpace({ space, received, sent, officeFirst }: Props) {
  const { today, tasks, cases, transactions, office } = space
  const push = usePush()
  const needsPush = push.state === 'off' || push.state === 'ios-install' || push.state === 'denied'

  const mine = (
    <div className="bx-grid">
      <div className="bx-s8 me-col">
        <Card title="مهامي" count={tasks.length} href="/tasks" empty="ما عندك مهام مفتوحة">{tasks.slice(0, SHOWN).map(t => <TaskRow key={t.id} t={t} today={today} />)}</Card>
        <Card title="دعاويي" count={cases.length} href="/cases" empty="ما عندك دعاوي مفتوحة باسمك">{cases.slice(0, SHOWN).map(c => <CaseRow key={c.id} c={c} today={today} />)}</Card>
        {transactions > 0 && <Link href="/commercial" className="me-tx"><span>معاملات تجارية مفتوحة باسمك</span><b className="num">{transactions}</b></Link>}
      </div>
      <div className="bx-s4 me-col">
        {needsPush && <PushCard />}
        <MyNotices received={received} sent={sent} />
      </div>
    </div>
  )

  const overview = office && (
    <div className="me-office">
      <h2 className="me-h">المكتب الآن</h2>
      <div className="bx-grid">
        <Card className="bx-s4" title="شنو متأخر" count={office.late.length} href="/tasks" empty="ما اكو شي متأخر">
          {office.late.slice(0, SHOWN).map(t => (
            <Link key={t.id} href={`/tasks?t=${t.id}`} className="me-row"><span className="me-main"><b>{t.title}</b><small>{t.who}</small></span><When date={t.task_date} today={today} /></Link>
          ))}
        </Card>
        <Card className="bx-s4" title="جلسات الأسبوع" count={office.sessions.length} href="/cases" empty="ما اكو جلسات خلال 7 أيام">{office.sessions.slice(0, SHOWN).map(c => <CaseRow key={c.id} c={c} today={today} />)}</Card>
        <Card className="bx-s4" title="منو ماسك شنو" count={office.team.length} empty="لا يوجد مستخدمون">
          {office.team.map(p => (
            <div key={p.id} className="me-row">
              <span className="me-main"><b>{p.name}</b><small>{[`${p.cases} دعاوي`, `${p.transactions} معاملات`, `${p.tasks} مهام`].join(' · ')}</small></span>
              {p.late > 0 && <span className="me-when is-late"><b>{p.late} متأخرة</b></span>}
            </div>
          ))}
        </Card>
      </div>
    </div>
  )

  return <div className="bx">{officeFirst ? <>{overview}<h2 className="me-h">شغلي</h2>{mine}</> : <>{mine}{overview}</>}</div>
}
