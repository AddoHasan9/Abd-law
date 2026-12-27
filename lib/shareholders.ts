/** حساب حصص الشركاء: الأسهم والنسب ورأس المال متزامنة دائماً (كان مكرراً في ثلاث نوافذ) */
import { formatNumberWithCommas } from '@/lib/constants'

export interface ShareholderRow { id: string; name: string; phone: string; share_amount: string; share_percentage: string }

export const toNumber = (v: string) => parseFloat(v.replace(/[^0-9.]/g, '')) || 0
const round2 = (n: number) => Math.round(n * 100) / 100

export const firstShareholder = (): ShareholderRow => ({ id: '1', name: '', phone: '', share_amount: '', share_percentage: '100' })

/** تغيّر رأس المال: شريك واحد يأخذه كله، والأكثر تُعاد حصصهم حسب نسبهم */
export function withCapital(rows: ShareholderRow[], capital: string): ShareholderRow[] {
  const cap = toNumber(capital)
  if (rows.length === 1) return [{ ...rows[0], share_amount: formatNumberWithCommas(capital), share_percentage: cap > 0 ? '100' : rows[0].share_percentage }]
  if (cap <= 0) return rows
  return rows.map(r => {
    const pct = parseFloat(r.share_percentage) || 0
    return pct > 0 ? { ...r, share_amount: formatNumberWithCommas(Math.round((pct / 100) * cap)) } : r
  })
}

/** شريك جديد بالحصة المتبقية */
export function addRow(rows: ShareholderRow[], capital: string, id = Date.now().toString()): ShareholderRow[] {
  const { remainingPct } = totals(rows, capital)
  const amount = Math.round((remainingPct / 100) * toNumber(capital))
  return [...rows, { id, name: '', phone: '', share_amount: amount > 0 ? formatNumberWithCommas(amount) : '', share_percentage: remainingPct > 0 ? String(remainingPct) : '' }]
}

export function removeRow(rows: ShareholderRow[], capital: string, id: string): ShareholderRow[] {
  if (rows.length <= 1) return rows
  const left = rows.filter(r => r.id !== id)
  return left.length === 1 && capital ? [{ ...left[0], share_amount: capital, share_percentage: '100' }] : left
}

export function updateRow(rows: ShareholderRow[], capital: string, id: string, field: Exclude<keyof ShareholderRow, 'id'>, value: string): ShareholderRow[] {
  const cap = toNumber(capital)
  return rows.map(r => {
    if (r.id !== id) return r
    if (field === 'share_amount') {
      const share_amount = formatNumberWithCommas(value), n = toNumber(share_amount)
      return { ...r, share_amount, share_percentage: n === 0 ? '0' : cap > 0 ? String(round2((n / cap) * 100)) : r.share_percentage }
    }
    if (field === 'share_percentage') {
      const share_percentage = value.replace(/[^0-9.]/g, ''), pct = parseFloat(share_percentage) || 0
      return { ...r, share_percentage, share_amount: pct === 0 ? '0' : cap > 0 ? formatNumberWithCommas(Math.round((pct / 100) * cap)) : r.share_amount }
    }
    return { ...r, [field]: value }
  })
}

export function totals(rows: ShareholderRow[], capital: string) {
  const cap = toNumber(capital)
  const shares = rows.reduce((s, r) => s + toNumber(r.share_amount), 0)
  const pct = round2(rows.reduce((s, r) => s + (parseFloat(r.share_percentage) || 0), 0))
  return { shares, pct, remainingShares: Math.max(0, cap - shares), remainingPct: Math.max(0, round2(100 - pct)), matched: cap > 0 && Math.abs(pct - 100) < 0.05, over: pct > 100 }
}
