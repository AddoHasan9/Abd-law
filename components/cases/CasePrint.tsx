'use client'
/** ورقة الدعوى للطباعة أو الحفظ PDF — تظهر عند الطباعة فقط */
import { baghdadDay } from '@/lib/date'
import { createPortal } from 'react-dom'
import { CASE_STATUS, CLIENT_ROLES, caseMoney, sortedPayments, sortedSessions, type LegalCase } from '@/lib/cases/model'
import { caseFacts, fmtCurrency, fullDate, time12 } from './format'

export default function CasePrint({ c }: { c: LegalCase }) {
  const { paid, left } = caseMoney(c)
  const facts: [string, string][] = [
    ['الحالة', CASE_STATUS[c.status].label], [`الموكل (${CLIENT_ROLES[c.client_role]})`, c.client_name],
    ...(c.opponent_name ? [[c.case_type === 'labor' ? 'الموظف' : 'الخصم', c.opponent_name] as [string, string]] : []),
    ...caseFacts(c),
    ...(c.current_state ? [['وين وصلت', c.current_state] as [string, string]] : []),
    ...(c.claim_amount != null ? [['المبلغ المطلوب', fmtCurrency(c.claim_amount)] as [string, string]] : []),
    ...(paid ? [['المدفوع', fmtCurrency(paid)] as [string, string]] : []),
    ...(paid && left != null ? [['الفرق', fmtCurrency(left)] as [string, string]] : []),
  ]
  return createPortal(
    <article className="print-sheet" dir="rtl" aria-hidden="true">
      <header><b>مكتب المحامي عبدالحسن الخزرجي</b><span>للمحاماة والاستشارات القانونية</span></header>
      <h1>{c.subject}</h1>
      <table><tbody>{facts.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
      {c.payments.length > 0 && (
        <>
          <h2>الدفعات</h2>
          <table>
            <thead><tr><th scope="col">التاريخ</th><th scope="col">المبلغ</th><th scope="col">ملاحظة</th></tr></thead>
            <tbody>{sortedPayments(c).map(p => <tr key={p.id}><td>{fullDate(p.paid_on)}</td><td>{fmtCurrency(p.amount)}</td><td>{p.note || '—'}</td></tr>)}</tbody>
          </table>
        </>
      )}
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
