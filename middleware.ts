/**
 * وسيط الجلسة
 * ------------------------------------------------------------
 * يحدّث كوكيز جلسة Supabase مع كل طلب، ويحمي مسارات التطبيق
 * من غير المسجّلين. هذا هو الحارس الأول قبل أي صفحة.
 */
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { isUserRole } from '@/lib/permissions'
import { NextResponse, type NextRequest } from 'next/server'

// /api/push/dispatch محمي بسرّ خاص (تستدعيه الجدولة بلا جلسة) · /sw.js عامل الإشعارات
const PUBLIC_PATHS = ['/login', '/auth', '/reset-password', '/api/push/dispatch', '/sw.js']

/** مهلة واحدة لكل التحقق (الجلسة + الحساب). Vercel يقطع الوسيط بعد 25 ثانية. */
const ACCESS_DEADLINE_MS = 8000

type Access = 'ok' | 'signed_out' | 'account_unavailable' | 'unreachable'

async function readAccess(supabase: SupabaseClient): Promise<Access> {
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user) return isAuthRetryableFetchError(authError) ? 'unreachable' : 'signed_out'
  const { data: profile, error } = await supabase.from('profiles').select('role, active').eq('id', user.id).maybeSingle()
  if (error) return 'unreachable'
  return profile?.active === true && isUserRole(profile.role) ? 'ok' : 'account_unavailable'
}

async function readAccessInTime(supabase: SupabaseClient): Promise<Access> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<Access>(resolve => {
    timer = setTimeout(() => resolve('unreachable'), ACCESS_DEADLINE_MS)
  })
  try {
    return await Promise.race([readAccess(supabase), deadline])
  } catch {
    return 'unreachable'
  } finally {
    clearTimeout(timer)
  }
}

/** الخادم لم يجب: لا دخول ولا إخراج من الحساب، بل صفحة تعيد المحاولة وحدها */
function unreachablePage() {
  return new NextResponse(
    `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="5"><title>الاتصال بطيء</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:Tajawal,system-ui,sans-serif;background:#F8FAFC;color:#0F172A;text-align:center"><main style="padding:24px"><h1 style="font-size:22px">الاتصال بالخادم بطيء حالياً</h1><p>حسابك وبياناتك بأمان. نعيد المحاولة تلقائياً خلال ثوانٍ.</p><p><a href="" style="color:#B93A0B;font-weight:700">إعادة المحاولة الآن</a></p></main></body></html>`,
    { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '5' } }
  )
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  const isPublic = PUBLIC_PATHS.some(p => path === p || path.startsWith(p + '/'))

  // Fast cookie detection — if no auth tokens exist in cookies, skip network roundtrips
  const allCookies = request.cookies.getAll()
  const hasAuthCookie = allCookies.some(c =>
    c.name.includes('auth-token') ||
    c.name.startsWith('sb-') ||
    c.name.includes('supabase')
  )

  if (!hasAuthCookie) {
    if (!isPublic) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return NextResponse.next({ request })
  }

  // إذا كان الطلب لصفحة تسجيل الدخول، نمرره فوراً دون انتظار خادم المصادقة لتسريع التحميل
  // صفحة الدخول ومسار الخروج لا يحتاجان التحقق من الجلسة مع خادم المصادقة (طلب شبكة إضافي)
  if (path === '/login' || path === '/auth/signout') {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const access = await readAccessInTime(supabase)
  if (isPublic || access === 'ok') return response

  let blocked: NextResponse
  if (access === 'unreachable') {
    blocked = unreachablePage()
  } else {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = access === 'account_unavailable' ? '?error=account_unavailable' : ''
    blocked = NextResponse.redirect(url)
  }
  // الجلسة قد تكون تجدّدت أثناء التحقق: كوكيزها تُحفظ حتى لو مُنع الطلب
  response.cookies.getAll().forEach(cookie => blocked.cookies.set(cookie))
  return blocked
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
