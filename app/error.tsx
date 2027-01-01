'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('App Runtime Error:', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--text)] font-sans antialiased text-right" dir="rtl">
      <div className="max-w-md w-full p-8 rounded-lg bg-[var(--surface)] border border-bad/30 shadow-modal text-center flex flex-col items-center gap-6">
        <div className="w-16 h-16 rounded-lg bg-bad/15 border border-bad/30 flex items-center justify-center text-bad text-2xl animate-pulse">
          <span className="material-symbols-outlined text-2xl">error_outline</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-[var(--text)] mb-2">حدث خطأ غير متوقع</h1>
          <p className="text-sm text-[var(--text-3)] leading-relaxed">
            واجه النظام مشكلة أثناء معالجة طلبك. تم تسجيل تفاصيل الخطأ للمراجعة.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full pt-2">
          <button
            onClick={() => reset()}
            className="flex-1 py-3 px-4 rounded-md bg-accent-fill text-[var(--on-accent)] font-medium text-sm hover:brightness-110 active:scale-98 transition flex items-center justify-center gap-2 shadow-card"
          >
            <span className="material-symbols-outlined text-xl">refresh</span>
            <span>إعادة المحاولة</span>
          </button>
          <Link
            href="/dashboard"
            className="py-3 px-4 rounded-md bg-[var(--surface-2)] border border-[var(--line-soft)] text-[var(--text)] font-medium text-sm hover:bg-[var(--surface-3)] transition flex items-center justify-center gap-2"
          >
            <span>الرئيسية</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
