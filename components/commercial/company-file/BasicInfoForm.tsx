'use client'

/** البيانات الأساسية والتكاليف */
import type { Dispatch, SetStateAction } from 'react'
import { formatNumberWithCommas } from '@/lib/constants'

interface Props {
  handleSaveBasicInfo: (e: React.FormEvent) => Promise<void>
  name: string
  canEdit: boolean
  setName: Dispatch<SetStateAction<string>>
  kind: string
  setKind: Dispatch<SetStateAction<string>>
  capital: string
  setCapital: Dispatch<SetStateAction<string>>
  activity: string
  setActivity: Dispatch<SetStateAction<string>>
  phone: string
  setPhone: Dispatch<SetStateAction<string>>
  certNo: string
  setCertNo: Dispatch<SetStateAction<string>>
  certDate: string
  setCertDate: Dispatch<SetStateAction<string>>
  accountantFee: string
  setAccountantFee: Dispatch<SetStateAction<string>>
  registrationFee: string
  setRegistrationFee: Dispatch<SetStateAction<string>>
  govFee: string
  setGovFee: Dispatch<SetStateAction<string>>
  otherExpenses: string
  setOtherExpenses: Dispatch<SetStateAction<string>>
  address: string
  setAddress: Dispatch<SetStateAction<string>>
  loading: boolean
}

export default function BasicInfoForm({ handleSaveBasicInfo, name, canEdit, setName, kind, setKind, capital, setCapital, activity, setActivity, phone, setPhone, certNo, setCertNo, certDate, setCertDate, accountantFee, setAccountantFee, registrationFee, setRegistrationFee, govFee, setGovFee, otherExpenses, setOtherExpenses, address, setAddress, loading }: Props) {
  return (
    <form onSubmit={handleSaveBasicInfo} className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line-soft)', paddingBottom: '8px' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', color: 'var(--accent)', fontWeight: 700 }}>البيانات الأساسية والمالية التفصيلية</h3>
        <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>رأس المال والأتعاب والرسوم الرسمية</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="field">
          <label htmlFor="co360-name">اسم الشركة الرسمية *</label>
          <input id="co360-name" type="text" className="input" value={name} disabled={!canEdit} onChange={e => setName(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="co360-kind">نوع الشركة</label>
          <select id="co360-kind" className="input" value={kind} disabled={!canEdit} onChange={e => setKind(e.target.value)}>
            <option value="محدودة">محدودة (م.م)</option>
            <option value="فردية">فردية (شخص واحد)</option>
            <option value="تضامنية">تضامنية</option>
            <option value="مساهِمة">مساهِمة</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="co360-capital">رأس المال الإجمالي (د.ع)</label>
          <input id="co360-capital" type="text" className="input num" value={capital} disabled={!canEdit} onChange={e => setCapital(formatNumberWithCommas(e.target.value))} placeholder="50,000,000" />
        </div>

        <div className="field">
          <label htmlFor="co360-activity">النشاط التجاري والصناعي</label>
          <input id="co360-activity" type="text" className="input" value={activity} disabled={!canEdit} onChange={e => setActivity(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="co360-phone">رقم الهاتف للاتصال</label>
          <input id="co360-phone" type="text" className="input num" value={phone} disabled={!canEdit} onChange={e => setPhone(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="co360-certno">رقم شهادة التأسيس</label>
          <input id="co360-certno" type="text" className="input num" value={certNo} disabled={!canEdit} onChange={e => setCertNo(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="co360-certdate">تاريخ شهادة التأسيس</label>
          <input id="co360-certdate" type="date" className="input" value={certDate} disabled={!canEdit} onChange={e => setCertDate(e.target.value)} />
        </div>
      </div>

      {/* Accounting Expenses & Breakdown Sub-section */}
      <div style={{ background: 'var(--surface-2)', padding: '16px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line-soft)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ fontSize: 'var(--fs-2)', fontWeight: 500, color: 'var(--accent)' }}>
          تفاصيل التكاليف والأتعاب المحاسبية والرسوم الحكومية
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div className="field">
            <label htmlFor="co360-accountant" style={{ fontSize: 'var(--fs-1)' }}>أتعاب المحاسب (د.ع)</label>
            <input id="co360-accountant" type="text" className="input num" value={accountantFee} disabled={!canEdit} onChange={e => setAccountantFee(formatNumberWithCommas(e.target.value))} placeholder="0" />
          </div>
          <div className="field">
            <label htmlFor="co360-registration" style={{ fontSize: 'var(--fs-1)' }}>رسوم التسجيل (د.ع)</label>
            <input id="co360-registration" type="text" className="input num" value={registrationFee} disabled={!canEdit} onChange={e => setRegistrationFee(formatNumberWithCommas(e.target.value))} placeholder="0" />
          </div>
          <div className="field">
            <label htmlFor="co360-gov" style={{ fontSize: 'var(--fs-1)' }}>الرسوم الحكومية (د.ع)</label>
            <input id="co360-gov" type="text" className="input num" value={govFee} disabled={!canEdit} onChange={e => setGovFee(formatNumberWithCommas(e.target.value))} placeholder="0" />
          </div>
          <div className="field">
            <label htmlFor="co360-other" style={{ fontSize: 'var(--fs-1)' }}>مصاريف أخرى (د.ع)</label>
            <input id="co360-other" type="text" className="input num" value={otherExpenses} disabled={!canEdit} onChange={e => setOtherExpenses(formatNumberWithCommas(e.target.value))} placeholder="0" />
          </div>
        </div>
      </div>

      <div className="field">
        <label htmlFor="co360-address">العنوان والموقع الجغرافي</label>
        <input id="co360-address" type="text" className="input" value={address} disabled={!canEdit} onChange={e => setAddress(e.target.value)} />
      </div>

      {canEdit && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '8px' }}>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'جاري الحفظ...' : 'حفظ التغييرات الأساسية والمالية'}
          </button>
        </div>
      )}
    </form>
  )
}
