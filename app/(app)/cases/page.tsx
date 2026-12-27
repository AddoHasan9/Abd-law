import CasesClient from '@/components/cases/CasesClient'
import { listCasesAction } from './actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'الدعاوي — مكتب المحامي عبدالحسن الخزرجي' }

export default async function CasesPage() {
  const res = await listCasesAction()
  return <CasesClient initial={res.success ? res.data || [] : []} loadError={res.success ? null : res.error} />
}
