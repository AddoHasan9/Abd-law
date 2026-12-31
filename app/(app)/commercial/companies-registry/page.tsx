import { isEstablishedCompany } from '@/lib/company-status'
import { listCompanies } from '@/lib/data/companies'
import CompaniesRegistryClient from '@/components/commercial/CompaniesRegistryClient'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata = {
  title: 'قسم الشركات — دليل وسجل الشركات المتأسسة',
  description: 'إدارة وإضافة بيانات الشركات المتأسسة والمسجلة بكافة تفاصيلها الرسمية والمساهمين والمديرين',
}

export default async function CompaniesRegistryPage() {
  const allCompanies = await listCompanies()

  // قسم الشركات يضم فقط الشركات المتأسسة والمنجزة بالكامل (التي تم إطلاق وديعتها أو تم إدراجها كشركة متأسسة مباشرة)
  // الشركات قيد التأسيس لا تظهر هنا إطلاقاً حتى يتم إطلاق وديعتها
  const establishedCompanies = allCompanies.filter(isEstablishedCompany)

  return <CompaniesRegistryClient companies={establishedCompanies} />
}
