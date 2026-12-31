/**
 * المدير المفوض — المصدر الوحيد هو جدول company_managers.
 * لكل شركة مدير فعّال واحد؛ المدراء السابقون يبقون في الجدول غير فعّالين كسجل تاريخي.
 */
import { dbWrite } from '@/lib/data/db-guard'
import { logTimelineEvent } from '@/lib/data/timeline'
import type { createAdminClient } from '@/lib/supabase/server'

type Admin = ReturnType<typeof createAdminClient>

async function activeManagers(admin: Admin, companyId: string): Promise<{ id: string; name: string }[]> {
  const { data } = await dbWrite(
    admin.from('company_managers').select('id, name').eq('company_id', companyId).eq('active', true).order('created_at', { ascending: false }),
    'company_managers',
  )
  return data ?? []
}

/** هل يختلف هذا الاسم عن المدير المعروض حالياً (أحدث مدير فعّال)؟ */
export async function managerWouldChange(admin: Admin, companyId: string, name: string): Promise<boolean> {
  const [current] = await activeManagers(admin, companyId)
  return current?.name.trim() !== name.trim()
}

/** يجعل هذا الاسم المدير الفعّال الوحيد. يُضاف الجديد قبل إيقاف القديم حتى لا تبقى الشركة بلا مدير إن فشلت خطوة. */
export async function setActiveManager(admin: Admin, companyId: string, managerName: string): Promise<void> {
  const name = managerName.trim()
  const active = await activeManagers(admin, companyId)
  const current = active.find(m => m.name.trim() === name)

  if (!current) await dbWrite(admin.from('company_managers').insert({ company_id: companyId, name, active: true }), 'company_managers')

  const previous = active.filter(m => m.id !== current?.id).map(m => m.id)
  if (previous.length) await dbWrite(admin.from('company_managers').update({ active: false }).in('id', previous), 'company_managers')

  if (!current) {
    await logTimelineEvent({
      company_id: companyId,
      event_type: 'manager_changed',
      title: `تعيين المدير المفوض: ${name}`,
      related_link: `/commercial/companies/${companyId}`,
    })
  }
}
