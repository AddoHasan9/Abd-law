'use client'
/** سؤال «بيها داخلية؟» — بلا جواب افتراضي، حتى لا تمر شركة بدون انتباه */
import { Mi } from '@/components/ui/Mi'
import { AUTHORITIES, WAIT_MAX, WAIT_MIN, type Authority } from '@/lib/clearance/model'

export interface ClearanceAnswer { required: boolean | null; authority: Authority | null }

export default function ClearanceQuestion({ value, onChange, hint, disabled }: { value: ClearanceAnswer; onChange: (v: ClearanceAnswer) => void; hint?: string | null; disabled?: boolean }) {
  const { required, authority } = value
  return (
    <fieldset className={`cl-q${required ? ' is-yes' : ''}`} disabled={disabled}>
      <legend className="sr-only">موافقة الداخلية أو الأمن الوطني</legend>
      <div className="cl-q-row">
        <span className="cl-shield" aria-hidden><Mi n="shield" /></span>
        <div className="cl-q-text">
          <b>هاي الشركة بيها داخلية أو أمن وطني؟ <span className="tk-req">*</span></b>
          <small>مثل البرمجة، الإلكترونيات، الإذاعة والإعلام.</small>
        </div>
        <div className="cl-seg" role="group" aria-label="جواب السؤال">
          <button type="button" aria-pressed={required === true} onClick={() => onChange({ required: true, authority })}>نعم</button>
          <button type="button" aria-pressed={required === false} onClick={() => onChange({ required: false, authority: null })}>لا</button>
        </div>
      </div>
      {hint && required !== true && (
        <p className="cl-hint" role="status"><Mi n="warning" /> النشاط أو الاسم بيه «{hint}»، وهذا غالباً يحتاج موافقة. تأكد قبل ما تختار «لا».</p>
      )}
      {required && (
        <div className="cl-q-more">
          <div className="cl-chips" role="group" aria-label="الجهة">
            {(Object.entries(AUTHORITIES) as [Authority, string][]).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={authority === k} onClick={() => onChange({ required: true, authority: authority === k ? null : k })}>{label}</button>
            ))}
          </div>
          <p>بعد شهادة التأسيس يذكّرك النظام يومياً بوصل الأدلة الجنائية، ثم بالكتاب، ثم بمراجعة المسجل بعد {WAIT_MIN} إلى {WAIT_MAX} يوماً.</p>
        </div>
      )}
    </fieldset>
  )
}
