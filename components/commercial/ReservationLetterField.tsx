'use client'
/** كتاب حجز الاسم التجاري: نعم/لا مع المحافظة */
import { Mi } from '@/components/ui/Mi'
import { IRAQ_GOVERNORATES } from '@/lib/constants'

interface Props { has: boolean; governorate: string; onHas: (v: boolean) => void; onGovernorate: (v: string) => void; id: string }

export default function ReservationLetterField({ has, governorate, onHas, onGovernorate, id }: Props) {
  return (
    <fieldset className="cl-q">
      <legend className="sr-only">كتاب حجز الاسم التجاري</legend>
      <div className="cl-q-row">
        <span className="cl-shield" aria-hidden><Mi n="bookmark" /></span>
        <div className="cl-q-text"><b>هل تمتلك الشركة كتاب حجز اسم تجاري؟</b></div>
        <div className="cl-seg" role="group" aria-label="كتاب حجز الاسم">
          <button type="button" aria-pressed={has} onClick={() => onHas(true)}>نعم</button>
          <button type="button" aria-pressed={!has} onClick={() => onHas(false)}>لا</button>
        </div>
      </div>
      {has && (
        <div className="cl-q-more field">
          <label htmlFor={id}>المحافظة الصادر منها الكتاب</label>
          <select id={id} className="input" value={governorate} onChange={e => onGovernorate(e.target.value)}>
            {IRAQ_GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
      )}
    </fieldset>
  )
}
