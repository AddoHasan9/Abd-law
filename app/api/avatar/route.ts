import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getAuthenticatedProfile } from '@/lib/auth/session'

/** صورة صاحب الجلسة فقط. تُحفظ في متصفحه يوماً، فلا تُقرأ من القاعدة مع كل صفحة. */
export async function GET() {
  const me = await getAuthenticatedProfile()
  if (!me) return new NextResponse(null, { status: 401 })
  const { data } = await createAdminClient().from('profiles').select('avatar_url').eq('id', me.id).maybeSingle()
  const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/.exec(data?.avatar_url || '')
  if (!match) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, max-age=3600' } })
  return new NextResponse(new Uint8Array(Buffer.from(match[2], 'base64')), {
    headers: { 'Content-Type': match[1], 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
  })
}
