import { listClearanceRows } from '@/lib/clearance/store'
import ClearancesClient from '@/components/clearance/ClearancesClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'موافقات الداخلية — مكتب المحامي عبد الحسن الخزرجي' }

export default async function ClearancesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const [{ c }, rows] = await Promise.all([searchParams, listClearanceRows()])
  return <ClearancesClient initial={rows} focusId={c} />
}
