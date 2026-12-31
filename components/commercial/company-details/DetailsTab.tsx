'use client'

/** زر تبويب واحد في نافذة تفاصيل الشركة */
import { Icon } from '@/components/ui/Icon'

interface Props {
  tab: { id: string; label: string; icon: string; }
  onSelect: () => void
  isActive: boolean
}

export default function DetailsTab({ tab, onSelect, isActive }: Props) {
  return (
    <button
      type="button"
      onClick={e => {
        onSelect()
        e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
      }}
      style={{
        padding: '12px 12px',
        border: 'none',
        background: isActive ? 'var(--surface)' : 'transparent',
        borderBottom: isActive ? '3px solid var(--accent)' : '3px solid transparent',
        color: isActive ? 'var(--accent)' : 'var(--text-2)',
        fontWeight: isActive ? 800 : 600,
        fontSize: 'var(--fs-3)',
        // تتوزع التبويبات على عرض النافذة كاملاً (ولا تنضغط أصغر من نصها)
        flex: '1 0 auto',
        justifyContent: 'center',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        whiteSpace: 'nowrap',
        borderRadius: 'var(--r-sm) var(--r-sm) 0 0',
        boxShadow: isActive ? '0 -3px 12px rgb(var(--shade) / .06)' : 'none',
        transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
        marginBottom: '-2px',
      }}
      className={isActive ? 'font-medium' : 'hover:text-[var(--text)] hover:bg-[var(--surface-3)]'}
    >
      <Icon name={tab.icon as 'build' | 'steps' | 'vault' | 'doc' | 'badge'} style={{ width: '18px', height: '18px' }} />
      <span>{tab.label}</span>
    </button>
  )
}
