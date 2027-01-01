/**
 * صفحة لوحة التحكم الرئيسية — T5
 * ------------------------------------------------------------
 * تعرض المؤشرات المالية والمعاملات والمهل العاجلة والأداء.
 */
import { getDashboardStats } from '@/lib/data/dashboard'
import { listProfiles } from '@/lib/data/profiles'
import { listCompanies } from '@/lib/data/companies'
import { checkAndTriggerCompanyDeadlineNotificationsAction } from '@/lib/data/deadline-notifications'
import { listClearanceRows } from '@/lib/clearance/store'
import { baghdadNow } from '@/lib/push/time'
import ClearanceBanner from '@/components/clearance/ClearanceBanner'
import Greeting from '@/components/dashboard/Greeting'
import DashboardClient from '@/components/dashboard/DashboardClient'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata = { title: 'لوحة التحكم | مكتب المحامي عبد الحسن الخزرجي' }

export default async function DashboardPage() {
  const [stats, profiles, companies, clearances] = await Promise.all([
    getDashboardStats(),
    listProfiles(),
    listCompanies().catch(() => []),
    listClearanceRows().catch(() => []),
  ])

  // تنفيذ فحص إشعارات المواعيد في الخلفية دون تعطيل أو تأخير استجابة لوحة التحكم
  checkAndTriggerCompanyDeadlineNotificationsAction().catch(() => {})

  return (
    <>
      <Greeting />
      <ClearanceBanner rows={clearances} today={baghdadNow().date} />
      <DashboardClient stats={stats} profiles={profiles} companies={companies} />
    </>
  )
}
