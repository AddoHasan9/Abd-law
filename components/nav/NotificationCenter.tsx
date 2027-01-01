'use client'

import { useVisiblePoll } from '@/lib/hooks/useVisiblePoll'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { answerNoticeAction } from '@/app/(app)/notifications/notice-actions'
import { NudgeButton } from '@/components/notices/NudgeHost'
import { NoticeStack } from '@/components/notices/NoticeStack'
import { needsAck } from '@/lib/notices/model'
import { runAction } from '@/components/ui/ConfirmDialog'
import { Icon } from '@/components/ui/Icon'
import { Portal } from '@/components/ui/Portal'
import { formatDate, formatTime } from '@/lib/constants'
import {
getNotificationsAction,
markNotificationReadAction,
markAllNotificationsReadAction
} from '@/app/(app)/notifications/actions'
import type { NotificationItem } from '@/types/database'

interface Props {
  initialCount?: number
}

export default function NotificationCenter({ initialCount = 0 }: Props) {
  const router = useRouter()
  const userId = usePermissions().profile?.id
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(initialCount)
  // مصدر واحد للعدد: يُبلَّغ به الشريط العلوي (قائمة الحساب) حتى لا يظهر رقمان مختلفان
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('notif-count', { detail: unreadCount }))
  }, [unreadCount])
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [loading, setLoading] = useState(false)

  const dropdownRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  /** موضع النافذة يُحسب من الزر نفسه، لأنها تُرسم داخل <body> (الشريط العلوي زجاجي ويحبس position: fixed) */
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const togglePanel = (btn: HTMLElement) => {
    if (isOpen) { setIsOpen(false); return }
    const r = btn.getBoundingClientRect()
    const w = Math.min(390, window.innerWidth - 16)
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8))
    setPos({ top: Math.round(r.bottom + 10), left: Math.round(left) })
    setIsOpen(true)
  }

  /** رسالة زميل جديدة: تظهر لحظة وصولها، أو أول ما يُفتح الموقع. وما ينتظر «استلمت» له بطاقته الثابتة */
  const known = useRef(new Set<string>())
  const announce = (list: NotificationItem[]) => {
    const fresh = list.filter(n => n.sender_id && !needsAck(n) && !n.acked_at && !n.is_read && !known.current.has(n.id))
    fresh.forEach(n => known.current.add(n.id))
    if (fresh.length > 2) { toast(`عندك ${fresh.length} رسائل جديدة من زملائك`, { action: { label: 'عرض', onClick: () => router.push('/me') } }); return }
    fresh.forEach(n => toast(n.title, { description: n.description || undefined, duration: 9000, action: { label: n.link_url ? 'فتح' : 'عرض', onClick: () => openItem(n) } }))
  }

  const markRead = async (item: NotificationItem) => {
    if (item.is_read) return
    const res = await runAction(markNotificationReadAction(item.id), 'الإشعارات · تعليم كمقروء')
    if (!res?.success) return
    setNotifications(prev => prev.map(n => (n.id === item.id ? { ...n, is_read: true } : n)))
    setUnreadCount(prev => Math.max(0, prev - 1))
  }
  const openItem = (item: NotificationItem) => {
    void markRead(item)
    if (item.link_url || item.sender_id) { setIsOpen(false); router.push(item.link_url || '/me') }
  }
  const acknowledge = async (id: string) => {
    const res = await runAction(answerNoticeAction(id, 'ack'), 'الإشعارات · استلمت')
    if (!res?.success) return false
    const wasUnread = notifications.some(n => n.id === id && !n.is_read)
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true, acked_at: new Date().toISOString() } : n)))
    if (wasUnread) setUnreadCount(prev => Math.max(0, prev - 1))
    return true
  }

  const fetchNotifications = async () => {
    setLoading(true)
    try {
      const res = await getNotificationsAction()
      if (res.success) {
        announce(res.data)
        setNotifications(res.data)
        setUnreadCount(res.unreadCount)
      }
    } catch {
      // قراءة خلفية دورية: انقطاع الاتصال اللحظي لا يستحق نافذة خطأ، وتُعاد المحاولة بعد 45 ثانية
    } finally {
      setLoading(false)
    }
  }

  // احتياط كل 90 ثانية والتبويب ظاهر فقط. الوصول الفوري: إشارة فارغة من الخادم عند إرسال زميل
  useVisiblePoll(fetchNotifications, 90_000)
  const refetch = useRef(fetchNotifications)
  refetch.current = fetchNotifications
  useEffect(() => {
    const run = () => void refetch.current()
    window.addEventListener('notices-refresh', run)
    if (!userId) return () => window.removeEventListener('notices-refresh', run)
    const supabase = createClient()
    const channel = supabase.channel(`inbox-${userId}`).on('broadcast', { event: 'new' }, run).subscribe()
    return () => { window.removeEventListener('notices-refresh', run); void supabase.removeChannel(channel) }
  }, [userId])

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node
      if (dropdownRef.current && !dropdownRef.current.contains(t) && !panelRef.current?.contains(t)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])



  const handleMarkAllRead = async () => {
    const res = await runAction(markAllNotificationsReadAction(), 'الإشعارات · تعليم الكل كمقروء')
    if (!res?.success) return
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    setUnreadCount(0)
  }

  const filteredNotifications = notifications.filter(n =>
    filter === 'unread' ? !n.is_read : true
  )

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'company_created':
        return <Icon name="build" />
      case 'step_completed':
        return <Icon name="steps" style={{ color: 'var(--ok)' }} />
      case 'deposit_stage':
        return <Icon name="vault" style={{ color: 'var(--warn)' }} />
      case 'direct':
        return <Icon name="send" />
      case 'reminder_alert':
        return <Icon name="bell" style={{ color: 'var(--bad)' }} />
      default:
        return <Icon name="bell" style={{ color: 'var(--text-2)' }} />
    }
  }

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <NoticeStack items={notifications} onAck={acknowledge} />
      {/* Bell Button */}
      <button
        type="button"
        className="icon-btn"
        onClick={e => togglePanel(e.currentTarget)}
        aria-label="الإشعارات"
        style={{ position: 'relative' }}
      >
        <Icon name="bell" />
        {unreadCount > 0 && (
          <span className="tb-badge num">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && pos && (
        <Portal>
      {/* Click Outside Veil */}
        <div
          onClick={() => setIsOpen(false)}
          className="flyout-veil"
          aria-hidden
        />

      {/* Flyout Panel (100% Solid Opaque Background) */}
        <div
          ref={panelRef}
          className="flyout-panel"
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            width: 'min(390px, calc(100vw - 16px))',
            maxHeight: `min(560px, calc(100dvh - ${pos.top}px - 16px))`,
            background: 'var(--surface)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r-lg)',
            boxShadow: 'var(--sh-modal)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '16px 16px',
              borderBottom: '1px solid var(--line-soft)',
              background: 'var(--surface-2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: 'var(--fs-4)', fontWeight: 700 }}>الإشعارات</span>
              <NudgeButton />
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                style={{
                  border: 'none',
                  background: 'none',
                  color: 'var(--text-2)',
                  fontSize: 'var(--fs-1)',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                تعليم الكل كمقروء
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div
            style={{
              display: 'flex',
              padding: '8px 12px',
              background: 'var(--surface-2)',
              borderBottom: '1px solid var(--line-soft)',
              gap: '8px',
            }}
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: 'var(--r-sm)',
                background: filter === 'all' ? 'var(--surface)' : 'transparent',
                color: filter === 'all' ? 'var(--text)' : 'var(--text-3)',
                fontSize: 'var(--fs-1)',
                fontWeight: filter === 'all' ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              الكل ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: 'var(--r-sm)',
                background: filter === 'unread' ? 'var(--surface)' : 'transparent',
                color: filter === 'unread' ? 'var(--text)' : 'var(--text-3)',
                fontSize: 'var(--fs-1)',
                fontWeight: filter === 'unread' ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              غير مقروء ({unreadCount})
            </button>
          </div>

          {/* Notification List */}
          <div className="nf-list" style={{ flex: 1, overflowY: 'auto' }}>
            {loading && notifications.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-3)', fontSize: 'var(--fs-2)' }}>
                جاري جلب الإشعارات...
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 'var(--fs-2)' }}>
                {filter === 'unread' ? 'لا توجد إشعارات غير مقروءة حالياً' : 'لا توجد إشعارات مسجلة'}
              </div>
            ) : (
              filteredNotifications.map(item => {
                // Determine severity colors
                const isUrgent = item.urgent || item.type === 'reminder_alert' || item.title.includes('غرامة') || item.title.includes('متأخرة')
                const isWarn = item.type === 'deposit_stage' || item.title.includes('ينتهي') || item.title.includes('قريباً')
                const isDone = item.type === 'step_completed' || item.title.includes('مكتملة')

                const tone = isUrgent ? 'bad' : isWarn ? 'warn' : isDone ? 'ok' : 'plain'

                return (
                  <div
                    key={item.id}
                    onClick={() => openItem(item)}
                    className={`nf-item nf-${tone}${item.is_read ? '' : ' is-unread'}`}
                  >
                    <div className="nf-ico">
                      {getTypeIcon(item.type || '')}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <span style={{ fontSize: 'var(--fs-2)', fontWeight: item.is_read ? 500 : 700, color: 'var(--text)' }}>
                          {item.title}
                        </span>
                        {!item.is_read && (
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              background: 'var(--accent-fill)',
                              flex: 'none',
                            }}
                          />
                        )}
                      </div>
                      {item.description && (
                        <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-2)', lineHeight: 1.4, marginBottom: '4px' }}>
                          {item.description}
                        </div>
                      )}
                      <div style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)', display: 'flex', gap: '8px' }}>
                        <span>{formatDate(item.created_at)}</span>
                        <span>•</span>
                        <span>{formatTime(item.created_at)}</span>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
        </Portal>
      )}
    </div>
  )
}
