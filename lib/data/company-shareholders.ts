import { dbWrite } from '@/lib/data/db-guard'
import type { createAdminClient } from '@/lib/supabase/server'

export interface ShareholderInput { id?: string; name: string; phone?: string; share_amount?: number; share_percentage?: number }

const signature = (rows: { name: string; share_amount?: number | null; share_percentage?: number | null; notes?: string | null }[]) =>
  JSON.stringify(rows.map(r => [r.name.trim(), Number(r.share_amount) || 0, Number(r.share_percentage) || 0, r.notes || '']).sort())

/**
 * يحفظ قائمة المساهمين. الإضافة والتعديل أولاً، ثم حذف من أُزيل من القائمة:
 * إذا فشل الحفظ يبقى المساهمون الحاليون كما هم.
 */
export async function saveShareholders(admin: ReturnType<typeof createAdminClient>, companyId: string, input: ShareholderInput[]): Promise<void> {
  const { data } = await dbWrite(
    admin.from('company_shareholders').select('id, name, share_amount, share_percentage, notes').eq('company_id', companyId),
    'company_shareholders',
  )
  const current = data ?? []
  const currentIds = new Set(current.map(r => r.id))
  const rows = input.filter(s => s.name.trim()).map(s => ({
    // معرّف الصف الجديد في الواجهة مؤقت، فلا يُقبل إلا معرّف مساهم محفوظ لهذه الشركة
    id: s.id && currentIds.has(s.id) ? s.id : crypto.randomUUID(),
    company_id: companyId,
    name: s.name.trim(),
    share_amount: s.share_amount || null,
    share_percentage: s.share_percentage || null,
    notes: s.phone ? `هاتف: ${s.phone}` : null,
  }))
  if (signature(rows) === signature(current)) return

  if (rows.length) await dbWrite(admin.from('company_shareholders').upsert(rows), 'company_shareholders')
  const kept = new Set(rows.map(r => r.id))
  const removed = current.filter(r => !kept.has(r.id)).map(r => r.id)
  if (removed.length) await dbWrite(admin.from('company_shareholders').delete().in('id', removed), 'company_shareholders')
}
