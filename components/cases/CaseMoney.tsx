'use client'
/** المبالغ: كم يطلب، كم دفعنا له، والفرق، مع سجل الدفعات */
import { useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { Mi } from '@/components/ui/Mi'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { caseMoney, sortedPayments, type LegalCase } from '@/lib/cases/model'
import { addPaymentAction, deletePaymentAction } from '@/app/(app)/cases/actions'
import MoneyInput from './MoneyInput'
import { fmtCurrency, fmtNumber, fullDate } from './format'

interface Props {
  c: LegalCase
  today: string
  canEdit: boolean
  busy: boolean
  run: (p: ReturnType<typeof addPaymentAction>, where: string, ok: string) => Promise<boolean>
}

export default function CaseMoney({ c, today, canEdit, busy, run }: Props) {
  const [adding, setAdding] = useState(false)
  const [amount, setAmount] = useState<number | null>(null)
  const [paidOn, setPaidOn] = useState(today)
  const [note, setNote] = useState('')
  const { paid, left } = caseMoney(c)

  const close = () => { setAdding(false); setAmount(null); setPaidOn(today); setNote('') }
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await run(addPaymentAction(c.id, { amount: amount || 0, paid_on: paidOn, note }), 'الدفعات', 'سُجلت الدفعة')) close()
  }
  const remove = async (id: string, n: number) => {
    if (await confirmAction({ title: 'حذف الدفعة', message: `ستُحذف دفعة ${fmtCurrency(n)} من السجل.`, tone: 'danger' })) run(deletePaymentAction(c.id, id), 'الدفعات', 'حُذفت الدفعة')
  }

  return (
    <section>
      <div className="cs-sec-h">
        <h4>المبالغ <span className="tk-opt">بالدينار</span></h4>
        {canEdit && !adding && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}><Icon name="plus" /> دفعة</button>}
      </div>
      <dl className="cs-money">
        <div><dt>المطلوب</dt><dd className="num">{c.claim_amount != null ? fmtNumber(c.claim_amount) : 'غير محدد'}</dd></div>
        <div><dt>دفعنا</dt><dd className="num">{fmtNumber(paid)}</dd></div>
        <div><dt>الفرق</dt><dd className="num">{left != null ? fmtNumber(left) : '—'}</dd></div>
      </dl>
      {adding && (
        <form className="cs-panel cs-pay-form" onSubmit={save}>
          <div className="cs-grid">
            <div className="field"><label htmlFor="cs-pay-n">المبلغ المدفوع (د.ع) <span className="tk-req">*</span></label><MoneyInput id="cs-pay-n" value={amount} onChange={setAmount} /></div>
            <div className="field"><label htmlFor="cs-pay-d">تاريخ الدفع <span className="tk-req">*</span></label><input id="cs-pay-d" type="date" className="input" required value={paidOn} onChange={e => setPaidOn(e.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="cs-pay-t">ملاحظة</label><input id="cs-pay-t" className="input" maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="مثلاً: مستحقات نهاية الخدمة، بوصل" /></div>
          <div className="cs-panel-foot">
            <button type="submit" className="btn btn-primary" disabled={busy || !amount}>{busy ? 'جارٍ الحفظ…' : 'حفظ الدفعة'}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={close}>إلغاء</button>
          </div>
        </form>
      )}
      {c.payments.length > 0 && (
        <ol className="cs-log">
          {sortedPayments(c).reverse().map(p => (
            <li key={p.id} className="is-done">
              <div><b className="num">{fmtCurrency(p.amount)}</b><span>{fullDate(p.paid_on)}{p.note ? ` · ${p.note}` : ''}</span></div>
              {canEdit && <button type="button" className="icon-btn" aria-label={`حذف دفعة ${fmtCurrency(p.amount)}`} disabled={busy} onClick={() => remove(p.id, p.amount)}><Mi n="delete" /></button>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
