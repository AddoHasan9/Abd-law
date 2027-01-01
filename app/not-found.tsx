import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--text)] font-sans antialiased text-right" dir="rtl">
      <div className="max-w-md w-full p-8 rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] shadow-modal text-center flex flex-col items-center gap-6">
        <div className="w-16 h-16 rounded-lg bg-[color:color-mix(in_srgb,var(--accent)_15%,transparent)] border border-[color:color-mix(in_srgb,var(--accent)_30%,transparent)] flex items-center justify-center text-[var(--accent)] text-2xl">
          <span className="material-symbols-outlined text-2xl">search_off</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-[var(--text)] mb-2">الصفحة غير موجودة (404)</h1>
          <p className="text-sm text-[var(--text-3)] leading-relaxed">
            عذراً، الرابط الذي تحاول الوصول إليه غير متوفر أو تم نقله إلى مسار آخر.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full pt-2">
          <Link
            href="/dashboard"
            className="flex-1 py-3 px-4 rounded-md bg-accent-fill text-[var(--on-accent)] font-medium text-sm hover:brightness-110 active:scale-98 transition flex items-center justify-center gap-2 shadow-card"
          >
            <span className="material-symbols-outlined text-xl">dashboard</span>
            <span>لوحة التحكم</span>
          </Link>
          <Link
            href="/commercial/companies"
            className="py-3 px-4 rounded-md bg-[var(--surface-2)] border border-[var(--line-soft)] text-[var(--text)] font-medium text-sm hover:bg-[var(--surface-3)] transition flex items-center justify-center gap-2"
          >
            <span>الشركات</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
