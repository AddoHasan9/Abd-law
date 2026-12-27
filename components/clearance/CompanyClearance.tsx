'use client'
/** يحمّل مسار الموافقة لشركة واحدة (داخل ملف الشركة) */
import { useEffect, useState } from 'react'
import { getClearanceAction } from '@/app/(app)/commercial/clearances/actions'
import type { ClearanceRow } from '@/lib/clearance/store'
import ClearanceTrack from './ClearanceTrack'

export default function CompanyClearance({ companyId }: { companyId: string }) {
  const [row, setRow] = useState<ClearanceRow | null>(null)
  useEffect(() => {
    let alive = true
    getClearanceAction(companyId).then(r => { if (alive) setRow(r) }).catch(() => null)
    return () => { alive = false }
  }, [companyId])
  if (!row) return null
  return (
    <section className="cl-box" aria-label="موافقة الداخلية أو الأمن الوطني">
      <h4>موافقة الداخلية / الأمن الوطني</h4>
      <ClearanceTrack key={row.company_id} row={row} onChange={setRow} files />
    </section>
  )
}
