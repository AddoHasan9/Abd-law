'use client'
import { formatNumberWithCommas } from '@/lib/constants'

/** حقل مبلغ بالدينار مع فواصل الآلاف */
export default function MoneyInput({ id, value, onChange, placeholder }: { id: string; value: number | null | undefined; onChange: (n: number | null) => void; placeholder?: string }) {
  return (
    <input id={id} className="input num" inputMode="numeric" placeholder={placeholder}
      value={value != null ? formatNumberWithCommas(String(value)) : ''}
      onChange={e => {
        const n = e.target.value.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\d]/g, '').slice(0, 15)
        onChange(n ? Number(n) : null)
      }} />
  )
}
