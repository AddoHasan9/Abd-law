import type { CompanyManager } from '@/types/database'

/** اسم المدير المفوض الفعّال من سجلات company_managers (الأحدث أولاً)، أو نص فارغ */
export const activeManagerName = (company?: { managers?: CompanyManager[] | null } | null): string =>
  company?.managers?.find(m => m.active)?.name || ''
