'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useSearchParams } from 'next/navigation'
import { Icon } from '@/components/ui/Icon'
import { NAV, type NavGroup, type NavLeaf } from '@/lib/nav'
import { can } from '@/lib/constants'
import type { Profile } from '@/types/database'
import DeadlineCard, { type DeadlineItem } from './DeadlineCard'

const STORE_KEY = 'nav-closed'

interface Props {
  profile: Profile | null
  deadline?: DeadlineItem | null
  deadlines?: DeadlineItem[]
  onNavigate?: () => void
  /** الحاسبة: طي الشريط إلى أيقونات فقط */
  collapsed?: boolean
  onToggleCollapse?: () => void
}

export default function Sidebar({
  profile, deadline, deadlines = [], onNavigate, collapsed = false, onToggleCollapse,
}: Props) {
  const pathname = usePathname()
  const params = useSearchParams()
  const typeParam = params.get('type')

  const [closed, setClosed] = useState<Set<string>>(new Set(['g-sys']))
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY)
      if (raw) {
        setClosed(new Set(JSON.parse(raw) as string[]))
      } else {
        setClosed(new Set(['g-sys']))
      }
    } catch {
      setClosed(new Set(['g-sys']))
    }
    setReady(true)
  }, [])

  // Auto-expand group if current route belongs to it
  useEffect(() => {
    if (pathname.startsWith('/settings')) {
      setClosed(prev => {
        if (prev.has('g-sys')) {
          const next = new Set(prev)
          next.delete('g-sys')
          return next
        }
        return prev
      })
    }
    if (pathname.startsWith('/commercial')) {
      setClosed(prev => {
        if (prev.has('g-com')) {
          const next = new Set(prev)
          next.delete('g-com')
          return next
        }
        return prev
      })
    }
  }, [pathname])

  const toggle = useCallback((key: string) => {
    setClosed(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      try { localStorage.setItem(STORE_KEY, JSON.stringify([...next])) } catch { }
      return next
    })
  }, [])

  // أقل صلاحية عند غياب الملف الشخصي (fail-closed) — يطابق إنفاذ الخادم.
  // الأدمن الحقيقي يملك صف profiles فعلي فيمرّ دوره كما هو.
  const currentRole = profile?.role || 'staff'

  const visible = (item: { cap?: string }) => {
    if (!item.cap) return true
    if (item.cap === '*') return currentRole === 'super_admin' || currentRole === 'admin'
    return can(currentRole, item.cap)
  }

  const isActive = (leaf: NavLeaf) => {
    const [base, query] = leaf.href.split('?')
    if (query) {
      const want = new URLSearchParams(query).get('type')
      return pathname === base && typeParam === want
    }
    if (base === '/commercial') {
      return pathname === base && !typeParam
    }
    if (base === '/settings') {
      return pathname === '/settings'
    }
    return pathname === base || (base !== '/' && pathname.startsWith(base + '/'))
  }

  // المؤشر المنزلق: يتبع العنصر تحت الفأرة أو المختار بلوحة المفاتيح
  const links = useRef<HTMLDivElement>(null)
  const glide = useRef<HTMLSpanElement>(null)
  const moveGlide = (e: React.SyntheticEvent) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('.nav-item'), box = links.current, g = glide.current
    if (!item || !box || !g) return
    let y = 0
    for (let n: HTMLElement | null = item; n && n !== box; n = n.offsetParent as HTMLElement | null) y += n.offsetTop
    g.style.height = `${item.offsetHeight}px`
    g.style.transform = `translateY(${y}px)`
    g.classList.add('is-on')
  }

  const renderLeaf = (leaf: NavLeaf) => (
    <Link key={leaf.key} href={leaf.href} onClick={onNavigate} className="nav-item" aria-current={isActive(leaf) ? 'page' : undefined} title={leaf.label}>
      {leaf.icon && <Icon name={leaf.icon} />}
      <span>{leaf.label}</span>
    </Link>
  )

  const renderGroup = (g: NavGroup) => {
    const items = g.items.filter(visible)
    if (!items.length) return null
    const body = items.map(renderLeaf)
    if (!g.label) return <div className="nav-group" key={g.key}>{body}</div>

    const shut = ready && closed.has(g.key)
    return (
      <div className="nav-group" key={g.key}>
        <div className="nav-head">
          {g.href
            ? <Link href={g.href} onClick={onNavigate} className="nav-item" title={g.label} aria-current={pathname === g.href && !typeParam ? 'page' : undefined}><span>{g.label}</span></Link>
            : <button type="button" className="nav-item" onClick={() => toggle(g.key)} tabIndex={-1}><span>{g.label}</span></button>}
          <button type="button" className="nav-toggle" onClick={() => toggle(g.key)} aria-expanded={!shut} aria-label={`${shut ? 'فتح' : 'طي'} ${g.label}`}><Icon name="chev" /></button>
        </div>
        <div className={`nav-body${shut ? '' : ' open'}`}><div>{body}</div></div>
      </div>
    )
  }

  return (
    <aside id="sidebar">
      <div className="side-head">
        <span className="side-logo"><Image src="/logo.png" alt="" width={32} height={32} priority /></span>
        <div className="side-id">
          <b title="مكتب المحامي عبدالحسن الخزرجي">مكتب المحامي عبدالحسن الخزرجي</b>
          <span>للمحاماة والاستشارات القانونية</span>
        </div>
        {onToggleCollapse && (
          <button type="button" className="side-collapse" onClick={onToggleCollapse} aria-label={collapsed ? 'توسيع القائمة' : 'طي القائمة'} title={collapsed ? 'توسيع القائمة' : 'طي القائمة'} aria-expanded={!collapsed}>
            <Icon name="chev" />
          </button>
        )}
      </div>

      <nav className="side-nav" aria-label="أقسام التطبيق">
        <div className="side-links" ref={links} onMouseOver={moveGlide} onFocus={moveGlide} onMouseLeave={() => glide.current?.classList.remove('is-on')}>
          <span className="nav-glide" ref={glide} aria-hidden />
          {NAV.map(renderGroup)}
        </div>
        <div className="side-foot">
          <DeadlineCard deadlines={deadlines} item={deadline} />
          <button type="button" className="nav-item side-help" title="دليل الاستخدام" onClick={() => { window.dispatchEvent(new Event('open-help')); onNavigate?.() }}>
            <Icon name="info" /><span>دليل الاستخدام</span>
          </button>
        </div>
      </nav>
    </aside>
  )
}
