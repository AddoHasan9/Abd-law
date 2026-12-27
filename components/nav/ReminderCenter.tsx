'use client'

import { useVisiblePoll } from '@/lib/hooks/useVisiblePoll'
import { useState, useEffect, useRef, useCallback } from 'react'
import { repeatShort } from '@/lib/push/time'
import { Mi } from '@/components/ui/Mi'
import { confirmAction, runAction } from '@/components/ui/ConfirmDialog'
import { Icon } from '@/components/ui/Icon'
import { Portal } from '@/components/ui/Portal'
import {
getRemindersAction,
toggleReminderCompleteAction,
deleteReminderAction
} from '@/app/(app)/reminders/actions'
import type { ReminderItem } from '@/types/database'
import ReminderModal from '@/components/reminders/ReminderModal'
import Link from 'next/link'

export default function ReminderCenter() {
  const [isOpen, setIsOpen] = useState(false)
  const [reminders, setReminders] = useState<ReminderItem[]>([])
  const [loading, setLoading] = useState(false)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingReminder, setEditingReminder] = useState<ReminderItem | null>(null)

  const dropdownRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  /** موضع النافذة يُحسب من الزر نفسه، لأنها تُرسم داخل <body> (الشريط العلوي زجاجي ويحبس position: fixed) */
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const togglePanel = (btn: HTMLElement) => {
    if (isOpen) { setIsOpen(false); return }
    const r = btn.getBoundingClientRect()
    const w = Math.min(380, window.innerWidth - 16)
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8))
    setPos({ top: Math.round(r.bottom + 10), left: Math.round(left) })
    setIsOpen(true)
  }

  const fetchReminders = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getRemindersAction('pending')
      if (res.success) {
        setReminders(res.data)
      }
    } catch {
      // قراءة خلفية دورية: نتجاهل الفشل العابر ونعيد المحاولة في الدورة التالية
    } finally {
      setLoading(false)
    }
  }, [])

  useVisiblePoll(fetchReminders, 90_000)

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

  const handleToggleComplete = async (item: ReminderItem, e: React.MouseEvent) => {
    e.stopPropagation()
    const nextState = !item.is_completed
    setReminders(prev => prev.filter(r => r.id !== item.id))
    await runAction(toggleReminderCompleteAction(item.id, nextState), 'التذكيرات · تحديث الحالة')
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!(await confirmAction({ title: 'حذف التذكير', tone: 'danger' }))) return
    setReminders(prev => prev.filter(r => r.id !== id))
    await runAction(deleteReminderAction(id), 'التذكيرات · الحذف')
  }

  const activeReminders = reminders.filter(r => !r.is_completed && !r.is_archived)

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      {/* Reminder Clock Button in Topbar */}
      <button
        type="button"
        className="icon-btn"
        onClick={e => togglePanel(e.currentTarget)}
        aria-label="التذكيرات الشخصية"
        style={{ position: 'relative' }}
        title="التذكيرات والملاحظات"
      >
        <Icon name="clock" />
        {activeReminders.length > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              minWidth: '18px',
              height: '18px',
              padding: '0 4px',
              borderRadius: '999px',
              background: 'var(--accent)',
              color: '#ffffff',
              fontSize: '10.5px',
              fontWeight: 700,
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 0 0 2px var(--surface)',
            }}
          >
            {activeReminders.length > 99 ? '99+' : activeReminders.length}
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

      {/* Flyout Panel */}
        <div
          ref={panelRef}
          className="flyout-panel"
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            width: 'min(380px, calc(100vw - 16px))',
            maxHeight: `min(560px, calc(100dvh - ${pos.top}px - 16px))`,
            background: 'var(--surface)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r-lg)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25), 0 2px 10px rgba(0, 0, 0, 0.1)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--line-soft)',
              background: 'var(--surface-2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="clock" style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: '14px', fontWeight: 700 }}>التذكيرات الشخصية</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                setEditingReminder(null)
                setIsModalOpen(true)
              }}
              style={{
                border: 'none',
                background: 'var(--accent)',
                color: '#fff',
                padding: '4px 10px',
                borderRadius: 'var(--r-sm)',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + إضافة تذكير
            </button>
          </div>

          {/* List */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
            {loading && activeReminders.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-3)', fontSize: '13px' }}>
                جاري جلب التذكيرات...
              </div>
            ) : activeReminders.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: '12.5px' }}>
                لا توجد تذكيرات قائمة حالياً 
              </div>
            ) : (
              activeReminders.map(item => (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--line-soft)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    transition: 'background 0.15s ease',
                  }}
                >
                  {!item.clearance_id && <input
                    type="checkbox"
                    aria-label={`إنجاز ${item.title}`}
                    checked={item.is_completed}
                    onChange={e => handleToggleComplete(item, e as unknown as React.MouseEvent)}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--ok)' }}
                  />}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
                      {item.title}
                    </div>

                    {item.notes && (
                      <div style={{ fontSize: '11.5px', color: 'var(--text-2)', lineHeight: 1.4 }}>
                        {item.notes}
                      </div>
                    )}

                    <div style={{ fontSize: '10.5px', color: 'var(--text-3)', marginTop: '2px', display: 'flex', gap: '8px' }}>
                      {item.due_date && (
                        <span><Mi n="event" />{item.due_date}{item.due_time && <><Mi n="schedule" className="ms-2" />{item.due_time}</>}{repeatShort(item.repeat) && <span className="rem-repeat">🔁 {repeatShort(item.repeat)}</span>}</span>
                      )}
                    </div>
                  </div>

                  {item.clearance_id ? (
                    <Link href={`/commercial/clearances?c=${item.clearance_id}`} onClick={() => setIsOpen(false)} className="cl-link">سجّل الخطوة</Link>
                  ) : <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false)
                        setEditingReminder(item)
                        setIsModalOpen(true)
                      }}
                      style={{ border: 'none', background: 'none', color: 'var(--text-2)', cursor: 'pointer', padding: '4px' }}
                      title="تعديل"
                    >
                      <Mi n="edit" />
                    </button>
                    <button
                      type="button"
                      onClick={e => handleDelete(item.id, e)}
                      style={{ border: 'none', background: 'none', color: 'var(--bad)', cursor: 'pointer', padding: '4px' }}
                      title="حذف"
                    >
                      <Mi n="delete" />
                    </button>
                  </div>}
                </div>
              ))
            )}
          </div>
        </div>
        </Portal>
      )}
      <ReminderModal isOpen={isModalOpen} editingReminder={editingReminder} onClose={() => { setIsModalOpen(false); void fetchReminders() }} />
    </div>
  )
}
