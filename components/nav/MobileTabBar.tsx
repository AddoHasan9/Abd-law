'use client'
/**
 * شريط سفلي عائم للهاتف: لوحة التحكم بالنص، وعلى جانبيها أكثر الأقسام استخداماً.
 * ينزل المستخدم فيصغر الشريط وينخفض (أيقونات فقط)، ويرجع كاملاً أول ما يصعد. الصفحات تفرض صلاحياتها بنفسها.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon } from '@/components/ui/Icon'
import { nextBarState } from '@/lib/tabbar'

const TABS = [
  { href: '/commercial', label: 'المعاملات', icon: 'brief', match: (p: string) => p === '/commercial' },
  { href: '/commercial/companies-registry', label: 'الشركات', icon: 'build2', match: (p: string) => p.startsWith('/commercial/companies') },
  { href: '/dashboard', label: 'لوحة التحكم', icon: 'grid', match: (p: string) => p === '/dashboard' },
  { href: '/me', label: 'مساحتي', icon: 'user', match: (p: string) => p === '/me' },
] as const

export default function MobileTabBar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname() || ''
  const [small, setSmall] = useState(false)

  useEffect(() => {
    setSmall(false)
    const root = document.getElementById('view-root')
    if (!root) return
    let state = { small: false, from: root.scrollTop }
    const onScroll = () => {
      const next = nextBarState(state, root.scrollTop, root.scrollHeight - root.clientHeight)
      if (next.small !== state.small) setSmall(next.small)
      state = next
    }
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => root.removeEventListener('scroll', onScroll)
  }, [pathname])

  return (
    <nav className={`tabbar${small ? ' is-small' : ''}`} aria-label="التنقل السريع">
      {TABS.map(t => {
        const on = t.match(pathname)
        return (
          <Link key={t.href} href={t.href} className={`tabbar-item${on ? ' is-on' : ''}`} aria-current={on ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </Link>
        )
      })}
      <button type="button" className="tabbar-item" onClick={onMenu} aria-label="فتح القائمة الكاملة">
        <Icon name="menu" />
        <span>القائمة</span>
      </button>
    </nav>
  )
}
