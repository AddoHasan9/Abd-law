'use client'
/** ورقة الدعوى للطباعة أو الحفظ PDF — تظهر عند الطباعة فقط */
import { baghdadDay } from '@/lib/date'
import { createPortal } from 'react-dom'
import { CASE_STAGES, CASE_STATUS, CASE_TYPES, CLIENT_ROLES, sortedSessions, type LegalCase } from '@/lib/cases/model'
import { fmtCurrency, fullDate, time12 } from './format'

export default function CasePrint({ c }: { c: LegalCase }) {
  const facts: [string, string | null | false | undefined][] = [
    ['المحكمة', c.court], ['رقم الدعوى', c.case_no], ['النوع', CASE_TYPES[c.case_type]], ['المرحلة', CASE_STAGES[c.stage]], ['الحالة', CASE_STATUS[c.status].label],
    [`الموكل (${CLIENT_ROLES[c.client_role]})`, c.client_name], ['الخصم', c.opponent_name], ['وكيل الخصم', c.opponent_lawyer], ['المحامي المسؤول', c.assignee_name],
    ['تاريخ الإقامة', c.filed_date && fullDate(c.filed_date)], ['مبلغ المطالبة', c.claim_amount != null && fmtCurrency(c.claim_amount)],
  ]
  return createPortal(
    <article className="print-sheet" dir="rtl" aria-hidden="true">
      <header><b>مكتب المحامي عبدالحسن الخزرجي</b><span>للمحاماة والاستشارات القانونية</span></header>
      <h1>{c.subject}</h1>
      <table><tbody>{facts.filter(([, v]) => v).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
      {c.decision_text && <><h2>الحكم{c.decision_date && ` (${fullDate(c.decision_date)})`}</h2><p>{c.decision_text}</p>{c.appeal_deadline && <p>آخر يوم للطعن: {fullDate(c.appeal_deadline)}</p>}</>}
      {c.sessions.length > 0 && (
        <>
          <h2>سجل الجلسات</h2>
          <table>
            <thead><tr><th scope="col">التاريخ</th><th scope="col">المطلوب</th><th scope="col">ما جرى</th></tr></thead>
            <tbody>{sortedSessions(c).reverse().map(s => <tr key={s.id}><td>{fullDate(s.session_date)}{s.session_time ? ` ${time12(s.session_time)}` : ''}</td><td>{s.purpose || '—'}</td><td>{s.result || '—'}</td></tr>)}</tbody>
          </table>
        </>
      )}
      {c.notes && <><h2>ملاحظات</h2><p>{c.notes}</p></>}
      <footer>طُبعت بتاريخ {fullDate(baghdadDay())}</footer>
    </article>,
    document.body,
  )
}
