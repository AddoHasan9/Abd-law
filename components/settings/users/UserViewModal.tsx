'use client'

/** بطاقة المستخدم */
import type { Dispatch, SetStateAction } from 'react'
import { Icon } from '@/components/ui/Icon'
import { formatDate } from '@/lib/constants'
import type { ProfileWithStats } from '@/lib/data/profiles'
import { type UserAuditRecord } from '@/app/(app)/settings/users/actions'

interface Props {
  setViewingUser: Dispatch<SetStateAction<ProfileWithStats | null>>
  viewingUser: ProfileWithStats
  auditLogs: UserAuditRecord[]
}

export default function UserViewModal({ setViewingUser, viewingUser, auditLogs }: Props) {
  return (
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={() => setViewingUser(null)} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': 'var(--modal-md, 560px)' } as React.CSSProperties}>
        <div className="modal-head">
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--r-sm)',
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Icon name="badge" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700 }}>بيانات المستخدم: {viewingUser.name}</h3>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>عرض بطاقة العضو وسجل التدقيق والنشاط</span>
          </div>
          <button type="button" onClick={() => setViewingUser(null)} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' }}>
          <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-3)] font-medium">اسم البروفايل:</span>
              <span className="text-sm font-medium text-[var(--text)]">{viewingUser.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-3)] font-medium">البريد الإلكتروني:</span>
              <span className="text-sm font-medium text-[var(--accent)] font-mono">{viewingUser.email || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-3)] font-medium">الدور الوظيفي:</span>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                {viewingUser.role}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-3)] font-medium">القسم والمسمى:</span>
              <span className="text-sm font-medium text-[var(--text-2)]">{viewingUser.dept || 'عام'} • {viewingUser.title || 'عضو فريق'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-3)] font-medium">رقم الهاتف:</span>
              <span className="text-sm font-medium text-[var(--text)] num">{viewingUser.phone || '—'}</span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold tracking-tight text-[var(--text-2)] mb-3 flex items-center gap-2">
              <Icon name="log" style={{ width: '15px', height: '15px' }} />
              <span>سجل تدقيق النشاط والتعديلات:</span>
            </h4>
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
              {auditLogs
                .filter(a => a.targetUserId === viewingUser.id)
                .map(a => (
                  <div key={a.id} className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] text-xs flex flex-col gap-1">
                    <span className="font-medium text-[var(--accent)]">{a.action}</span>
                    <span className="text-[var(--text-2)]">{a.details}</span>
                    <span className="text-xs text-[var(--text-3)] mt-1">
                      بواسطة: {a.performedBy} • {formatDate(a.timestamp, true)}
                    </span>
                  </div>
                ))}
              {auditLogs.filter(a => a.targetUserId === viewingUser.id).length === 0 && (
                <div className="text-xs text-[var(--text-3)] p-3 rounded-lg bg-[var(--surface-2)] text-center">
                  لا توجد سجلات تدقيق سابقة لهذا الحساب.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button
            type="button"
            onClick={() => setViewingUser(null)}
            className="btn btn-ghost"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  )
}
