import { baghdadDay } from '@/lib/date'
import { useRecordNotice } from '@/components/notices/useRecordNotice'
import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { Mi } from '@/components/ui/Mi'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/ui/Icon'
import { createCompanyFormationAction } from '@/app/(app)/commercial/companies/actions'
import { getActiveLawyersAction } from '@/app/(app)/settings/users/actions'
import { FORMATION_SERVICES, formatNumberWithCommas } from '@/lib/constants'
import { firstShareholder, withCapital, type ShareholderRow } from '@/lib/shareholders'
import ShareholdersEditor from './ShareholdersEditor'
import ReservationLetterField from './ReservationLetterField'
import FormationServiceChecklist from './FormationServiceChecklist'
import ClearanceQuestion, { type ClearanceAnswer } from '@/components/clearance/ClearanceQuestion'
import { checkClearance } from '@/components/clearance/ClearanceAlert'
import { activityHint } from '@/lib/clearance/model'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'

interface Props {
  isOpen: boolean
  onClose: () => void
}

export default function NewCompanyModal({ isOpen, onClose }: Props) {
  useModalBodyLock(isOpen)
  const router = useRouter()
  const notice = useRecordNotice()
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // كتاب الحجز والمحافظة
  const [hasReservationLetter, setHasReservationLetter] = useState(false)
  const [reservationGovernorate, setReservationGovernorate] = useState('بغداد')

  // النشاط وموافقة الداخلية / الأمن الوطني
  const [companyName, setCompanyName] = useState('')
  const [activity, setActivity] = useState('')
  const [clearance, setClearance] = useState<ClearanceAnswer>({ required: null, authority: null })

  // رأس المال والأتعاب
  const [capital, setCapital] = useState('')
  const [fee, setFee] = useState('')
  const [selectedLawyerId, setSelectedLawyerId] = useState('db13125d-3aa1-46ab-9159-8fad18746623')
  const [lawyers, setLawyers] = useState<Array<{ id: string; name: string }>>([
    { id: 'db13125d-3aa1-46ab-9159-8fad18746623', name: 'منتظر الخزرجي' }
  ])

  useEffect(() => {
    setMounted(true)
    async function loadLawyers() {
      const res = await getActiveLawyersAction()
      if (res.success && res.data && res.data.length > 0) {
        setLawyers(res.data)
        if (!selectedLawyerId) {
          setSelectedLawyerId(res.data[0].id)
        }
      }
    }
    loadLawyers()
  }, [selectedLawyerId])

  useModalBodyLock(isOpen)

  // قائمة المساهمين / الشركاء الديناميكية مع عدد الأسهم والنسبة المئوية
  const [shareholders, setShareholders] = useState<ShareholderRow[]>(() => [firstShareholder()])

  // مصفوفة الخدمات المفعلة
  const [selectedServices, setSelectedServices] = useState<string[]>(
    FORMATION_SERVICES.filter(s => s.defaultChecked).map(s => s.id)
  )

  if (!mounted || !isOpen) return null

  // معالجة تغيير رأس المال وتحديث نسب وأسهم الشركاء
  const handleCapitalChange = (rawVal: string) => {
    const formatted = formatNumberWithCommas(rawVal)
    setCapital(formatted)
    setShareholders(rows => withCapital(rows, formatted))
  }

  const toggleService = (id: string) => {
    const svc = FORMATION_SERVICES.find(s => s.id === id)
    if (svc?.locked) return
    setSelectedServices(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    const formData = new FormData(e.currentTarget)
    const name = formData.get('name')?.toString()?.trim() || ''
    if (!name) {
      setError('يرجى إدخال اسم الشركة (إلزامي)')
      return
    }

    if (clearance.required === null) {
      setError('جاوب على سؤال الداخلية والأمن الوطني قبل الحفظ')
      return
    }

    setLoading(true)

    const lawyer_id = selectedLawyerId || formData.get('lawyer_id')?.toString() || lawyers[0]?.id || 'db13125d-3aa1-46ab-9159-8fad18746623'
    const kind = shareholders.length > 1 ? 'محدودة' : 'فردية'
    const capitalRaw = capital || formData.get('capital')?.toString() || '0'
    const capitalNum = parseFloat(capitalRaw.replace(/[^0-9.]/g, '')) || 0
    const manager = formData.get('manager')?.toString()?.trim() || ''
    const phone = formData.get('phone')?.toString()?.trim() || ''
    const address = formData.get('address')?.toString()?.trim() || ''
    const has_reservation_letter = hasReservationLetter
    const reservation_letter_governorate = hasReservationLetter ? reservationGovernorate : ''
    const lacks = formData.get('lacks')?.toString()?.trim() || ''
    const status = formData.get('status')?.toString() || 'progress'
    const feeRaw = formData.get('fee')?.toString() || '0'
    const feeVal = parseFloat(feeRaw.replace(/[^0-9.]/g, '')) || 0
    const currency = formData.get('currency')?.toString() || 'IQD'
    const tx_date = formData.get('tx_date')?.toString() || baghdadDay()
    const due_date = formData.get('due_date')?.toString() || ''
    const notes = formData.get('notes')?.toString()?.trim() || ''

    let cleanShareholders = shareholders
      .filter(s => s.name.trim())
      .map(s => ({
        name: s.name.trim(),
        phone: s.phone.trim(),
        share_amount: parseFloat(s.share_amount.replace(/[^0-9.]/g, '')) || 0,
        share_percentage: parseFloat(s.share_percentage) || 0,
      }))

    // If no shareholders entered but manager is provided, use manager as single shareholder
    if (cleanShareholders.length === 0 && manager) {
      cleanShareholders = [{
        name: manager,
        phone: phone,
        share_amount: capitalNum,
        share_percentage: 100,
      }]
    }

    const lockedServices = FORMATION_SERVICES.filter(s => s.locked).map(s => s.id)
    const services = Array.from(new Set([...selectedServices, ...lockedServices]))

    const res = await createCompanyFormationAction({
      name,
      kind,
      capital: capitalNum,
      lawyer_id,
      manager,
      activity: activity.trim(),
      clearance: { required: clearance.required, authority: clearance.authority },
      phone,
      address,
      has_reservation_letter,
      reservation_letter_governorate,
      lacks,
      status,
      fee: feeVal,
      currency,
      services,
      tx_date,
      due_date,
      notes,
      shareholders: cleanShareholders,
    })

    setLoading(false)

    if (res.success) {
      toast.success('تم إنشاء معاملة التأسيس بنجاح')
      if (res.company) notice.send({ kind: 'formation', id: res.company.id })
      router.refresh()
      onClose()
      if (clearance.required && res.company) void checkClearance(res.company.id)
    } else {
      setError(res.error || 'حدث خطأ أثناء حفظ بيانات تأسيس الشركة')
    }
  }

  return createPortal(
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={onClose} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': 'var(--modal-xl, 880px)' } as React.CSSProperties}>
        
        {/* Head */}
        <div className="modal-head">
          <div className="co-ico" style={{ width: '40px', height: '40px', borderRadius: 'var(--r-sm)', background: 'var(--tile)', color: 'var(--on-tile)', display: 'grid', placeItems: 'center' }}>
            <Icon name="build" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3>تأسيس شركة جديدة</h3>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>إدخال تفاصيل العميل، الأتعاب، المساهمين، والخدمات المشمولة</span>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="cs-form">
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {notice.field}
          {/* 1. بيانات الشركة الأساسية */}
          <div style={{ borderBottom: '1px solid var(--line-soft)', paddingBottom: '16px' }}>
            <h4 style={{ fontSize: 'var(--fs-3)', fontWeight: 700, color: 'var(--text)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="build" />
              <span>بيانات الشركة والتأسيس</span>
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="field">
                <label htmlFor="modal-co-name">اسم الشركة *</label>
                <input
                  id="modal-co-name"
                  name="name"
                  type="text"
                  required
                  className="input"
                  placeholder="مثال: شركة الرافدين للتجارة العامة والمقاولات م.م"
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                <div className="field">
                  <label htmlFor="modal-co-capital">رأس المال (د.ع) *</label>
                  <input
                    id="modal-co-capital"
                    name="capital"
                    type="text"
                    className="input num"
                    placeholder="50,000,000"
                    value={capital}
                    onChange={e => handleCapitalChange(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="modal-co-mgr">المدير المفوض</label>
                  <input
                    id="modal-co-mgr"
                    name="manager"
                    type="text"
                    className="input"
                    placeholder="اسم المدير المفوض"
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="modal-co-activity">نشاط الشركة</label>
                <input
                  id="modal-co-activity"
                  type="text"
                  className="input"
                  placeholder="مثال: برمجة وتصميم المواقع، تجارة الإلكترونيات"
                  value={activity}
                  onChange={e => setActivity(e.target.value)}
                />
              </div>

              <ClearanceQuestion value={clearance} onChange={v => { setClearance(v); setError(null) }} hint={activityHint(activity, companyName)} disabled={loading} />

              {/* عنوان الشركة */}
              <div className="field">
                <label htmlFor="modal-co-address">عنوان الشركة (المقر / المحافظة / المنطقة)</label>
                <input
                  id="modal-co-address"
                  name="address"
                  type="text"
                  className="input"
                  placeholder="مثال: بغداد - الكرادة - شارع العرصات"
                />
              </div>

              <ReservationLetterField id="modal-reservation-gov" has={hasReservationLetter} onHas={setHasReservationLetter} governorate={reservationGovernorate} onGovernorate={setReservationGovernorate} />
            </div>
          </div>

          <ShareholdersEditor idPrefix="new-sh" rows={shareholders} capital={capital} onChange={setShareholders} />

          {/* 3. الأتعاب والخدمات المشمولة */}
          <div style={{ borderBottom: '1px solid var(--line-soft)', paddingBottom: '16px' }}>
            <h4 style={{ fontSize: 'var(--fs-3)', fontWeight: 700, color: 'var(--text)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="wallet" />
              <span>تفاصيل المعاملة والأتعاب والخدمات</span>
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div className="field">
                  <label htmlFor="modal-tx-status">حالة المعاملة</label>
                  <select id="modal-tx-status" name="status" className="input" defaultValue="progress">
                    <option value="progress">قيد الإنجاز</option>
                    <option value="done">مكتملة</option>
                    <option value="hold">معلقة</option>
                    <option value="lacks">نواقص مستندات</option>
                    <option value="fees">أُستلمت الأتعاب</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="modal-tx-fee">المبلغ المستلم / الأتعاب</label>
                  <input
                    id="modal-tx-fee"
                    name="fee"
                    type="text"
                    className="input num"
                    placeholder="1,500,000"
                    value={fee}
                    onChange={e => setFee(formatNumberWithCommas(e.target.value))}
                  />
                </div>

                <div className="field">
                  <label htmlFor="modal-tx-curr">العملة</label>
                  <select id="modal-tx-curr" name="currency" className="input" defaultValue="IQD">
                    <option value="IQD">دينار عراقي (IQD)</option>
                    <option value="USD">دولار أمريكي (USD $)</option>
                  </select>
                </div>
              </div>

              {/* مربعات اختيار الخدمات المشمولة */}
              <FormationServiceChecklist selected={selectedServices} onToggle={toggleService} />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div className="field">
                  <label htmlFor="modal-tx-lawyer" style={{ fontWeight: 500, color: 'var(--accent)' }}>
                    المحامي المكلّف / المسؤول *
                  </label>
                  <select
                    id="modal-tx-lawyer"
                    name="lawyer_id"
                    className="input"
                    value={selectedLawyerId}
                    onChange={e => setSelectedLawyerId(e.target.value)}
                  >
                    {lawyers.map(l => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="modal-tx-start">تاريخ بدء المعاملة</label>
                  <input
                    id="modal-tx-start"
                    name="tx_date"
                    type="date"
                    className="input"
                    defaultValue={baghdadDay()}
                  />
                </div>

                <div className="field">
                  <label htmlFor="modal-tx-due">تاريخ الإنجاز المتوقع</label>
                  <input
                    id="modal-tx-due"
                    name="due_date"
                    type="date"
                    className="input"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4. الملاحظات والنواقص */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <div className="field">
              <label htmlFor="modal-co-notes">ملاحظات المعاملة والتفاصيل</label>
              <textarea
                id="modal-co-notes"
                name="notes"
                rows={2}
                className="input"
                placeholder="تفاصيل العقد والملاحظات الخاصة..."
              />
            </div>

            <div className="field">
              <label htmlFor="modal-co-lacks">نواقص المستندات (المطلوبات)</label>
              <textarea
                id="modal-co-lacks"
                name="lacks"
                rows={2}
                className="input"
                placeholder="مثال: صورة قيد الأحوال، الميزانية التدقيقية..."
              />
            </div>
          </div>

          </div>

          {/* Foot */}
          <div className="modal-foot" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {error && (
              <div className="login-err" style={{ width: '100%', marginBottom: 0 }}>
                <Mi n="warning" />{error}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px', width: '100%' }}>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ minWidth: '160px' }}>
                {loading ? 'جاري التأسيس...' : 'تأسيس الشركة'}
              </button>
              <button type="button" onClick={onClose} className="btn btn-ghost" disabled={loading}>
                إلغاء
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
