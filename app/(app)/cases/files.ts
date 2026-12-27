'use server'

/** ملفات الدعوى (لوائح، قرارات، تبليغات). القائمة بلا محتوى، والملف نفسه يُجلب عند فتحه فقط */
import { createAdminClient } from '@/lib/supabase/server'
import { getCurrentUserProfile, requirePermission } from '@/lib/auth/require-permission'
import { MAX_FILE_BYTES, sniffMime } from '@/lib/files'

export interface CaseFile { id: string; file_name: string; mime_type: string; size_bytes: number; created_at: string }
type Result<T = undefined> = { success: true; data?: T } | { success: false; error: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const INFO = 'id, file_name, mime_type, size_bytes, created_at'
const MAX_FILES = 40

export async function listCaseFilesAction(caseId: string): Promise<CaseFile[]> {
  if (!UUID_RE.test(caseId) || (await requirePermission('transactions', 'view'))) return []
  const { data } = await createAdminClient().from('case_files').select(INFO).eq('case_id', caseId).order('created_at', { ascending: false })
  return (data as CaseFile[]) || []
}

export async function getCaseFileAction(id: string): Promise<string | null> {
  if (!UUID_RE.test(id) || (await requirePermission('transactions', 'view'))) return null
  const { data } = await createAdminClient().from('case_files').select('data_url').eq('id', id).maybeSingle()
  return data?.data_url || null
}

export async function uploadCaseFileAction(caseId: string, name: string, file: Blob): Promise<Result<CaseFile>> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  if (!UUID_RE.test(caseId)) return { success: false, error: 'الدعوى غير موجودة' }
  if (!(file instanceof Blob) || file.size === 0) return { success: false, error: 'لم يصل الملف. حاول مجدداً' }
  if (file.size > MAX_FILE_BYTES) return { success: false, error: 'حجم الملف كبير (الحد الأقصى 4 ميغابايت)' }
  const buf = Buffer.from(await file.arrayBuffer())
  const mime = sniffMime(buf)
  if (!mime) return { success: false, error: 'يُقبل ملف صورة (JPG أو PNG أو WebP) أو PDF فقط' }
  const admin = createAdminClient()
  const { count } = await admin.from('case_files').select('id', { count: 'exact', head: true }).eq('case_id', caseId)
  if ((count || 0) >= MAX_FILES) return { success: false, error: `وصلت الدعوى إلى الحد الأقصى (${MAX_FILES} ملفاً)` }
  const me = await getCurrentUserProfile()
  const { data, error } = await admin.from('case_files').insert({
    case_id: caseId, file_name: String(name || '').trim().slice(0, 160) || 'ملف', mime_type: mime, size_bytes: buf.length,
    data_url: `data:${mime};base64,${buf.toString('base64')}`, uploaded_by: me?.id ?? null,
  }).select(INFO).single()
  if (error || !data) { console.error('uploadCaseFileAction:', error?.message); return { success: false, error: 'تعذر حفظ الملف. حاول مجدداً' } }
  return { success: true, data: data as CaseFile }
}

export async function deleteCaseFileAction(id: string): Promise<Result> {
  const denied = await requirePermission('transactions', 'edit')
  if (denied) return denied
  if (!UUID_RE.test(id)) return { success: false, error: 'الملف غير موجود' }
  const { error } = await createAdminClient().from('case_files').delete().eq('id', id)
  return error ? { success: false, error: 'تعذر حذف الملف' } : { success: true }
}
