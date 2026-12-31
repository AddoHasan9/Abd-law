'use client'

/** جدول المستخدمين */
import type { UserRole } from '@/types/database'
import type { Dispatch, SetStateAction } from 'react'
import { formatDate } from '@/lib/constants'
import type { ProfileWithStats } from '@/lib/data/profiles'

const ROLE_BADGES: Record<UserRole, { label: string; badgeClass: string; desc: string }> = {
  super_admin: {
    label: 'مدير النظام الأعلى',
    badgeClass: 'bg-bad/15 text-bad border border-bad/30',
    desc: 'تحكم مطلق بإدارة المستخدمين ومنح الأدوار والصلاحيات واستعادة الأرشيف',
  },
  admin: {
    label: 'مدير النظام',
    badgeClass: 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[color:color-mix(in_srgb,var(--accent-fill)_30%,transparent)]',
    desc: 'إشراف شامل على كافة الأقسام والمستخدمين والعمليات',
  },
  manager: {
    label: 'مدير العمليات',
    badgeClass: 'bg-ok/15 text-[var(--ok)] border border-ok/30',
    desc: 'إدارة وتوجيه المعاملات وسير العمل وفرق المحامين والموظفين',
  },
  lawyer: {
    label: 'محامي ومستشار',
    badgeClass: 'bg-accent/15 text-[var(--warn)] border border-accent/30',
    desc: 'تولّي وتنفيذ المعاملات والمهام الموكلة إليه حصراً',
  },
  staff: {
    label: 'موظف إداري',
    badgeClass: 'bg-[var(--surface-3)] text-[var(--text-3)] border border-[var(--line-soft)]',
    desc: 'صلاحيات استعراض وإدخال بيانات بيئية مخصصة',
  },
}

interface Props {
  filteredProfiles: ProfileWithStats[]
  activeMenuUser: ProfileWithStats | null
  setActiveMenuUser: Dispatch<SetStateAction<ProfileWithStats | null>>
  setMenuCoords: Dispatch<SetStateAction<{ top?: number; bottom?: number; right: number; } | null>>
}

export default function UsersTable({ filteredProfiles, activeMenuUser, setActiveMenuUser, setMenuCoords }: Props) {
  return (
    <table className="stackable w-full text-right text-sm border-collapse">
      <thead>
        <tr className="bg-[var(--surface-2)] text-[var(--text-3)] text-xs font-medium uppercase tracking-wider border-b border-[var(--glass-border)]">
          <th className="whitespace-nowrap py-4 px-4">الاسم الكامل</th>
          <th className="whitespace-nowrap py-4 px-4">البريد الإلكتروني</th>
          <th className="whitespace-nowrap py-4 px-4">الدور الوظيفي</th>
          <th className="whitespace-nowrap py-4 px-4">القسم</th>
          <th className="whitespace-nowrap py-4 px-4">الهاتف</th>
          <th className="whitespace-nowrap py-4 px-4 text-center">الحالة</th>
          <th className="whitespace-nowrap py-4 px-4">آخر دخول</th>
          <th className="whitespace-nowrap py-4 px-4">تاريخ الإنشاء</th>
          <th className="whitespace-nowrap py-4 px-4 text-center">الإجراءات</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[color:color-mix(in_srgb,var(--glass-border)_50%,transparent)]">
        {filteredProfiles.map(u => {
          const roleBadge = ROLE_BADGES[u.role] || ROLE_BADGES.lawyer
          const userEmail = u.email || '—'

          return (
            <tr
              key={u.id}
              className={`hover:bg-[var(--surface-3)] transition-colors ${
                u.active ? 'opacity-100' : 'opacity-60 bg-[color:color-mix(in_srgb,var(--surface-2)_40%,transparent)]'
              }`}
            >
              {/* Full Name & Avatar */}
              <td className="py-4 px-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-base flex-none ${
                      u.role === 'super_admin'
                        ? 'bg-bad/20 text-bad border border-bad/30'
                        : u.active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[color:color-mix(in_srgb,var(--accent)_30%,transparent)]'
                        : 'bg-[var(--surface-3)] text-[var(--text-3)]'
                    }`}
                  >
                    {u.name.slice(0, 1)}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-[var(--text)] truncate">{u.name}</span>
                    <span className="text-xs text-[var(--text-3)] truncate">{u.title || 'عضو فريق'}</span>
                  </div>
                </div>
              </td>

              {/* Email */}
              <td className="py-4 px-4 text-xs text-[var(--text-2)] font-mono ltr text-right">
                {userEmail}
              </td>

              {/* Role Badge */}
              <td className="py-4 px-4">
                <span className={`inline-block whitespace-nowrap px-3 py-1 rounded-full text-xs font-medium shadow-card ${roleBadge.badgeClass}`}>
                  {roleBadge.label}
                </span>
              </td>

              {/* Department */}
              <td className="py-4 px-4 text-xs font-medium text-[var(--text-2)]">
                {u.dept || 'عام'}
              </td>

              {/* Phone */}
              <td className="py-4 px-4 text-xs font-medium text-[var(--text-2)] num">
                {u.phone || '—'}
              </td>

              {/* Status */}
              <td className="py-4 px-4 text-center">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium inline-flex items-center gap-2 ${
                    u.active
                      ? 'bg-ok/15 text-[var(--ok)] border border-ok/30'
                      : 'bg-text3/15 text-text3 border border-line'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${u.active ? 'bg-ok-fill ' : 'bg-surface-2'}`} />
                  <span>{u.active ? 'نشط' : 'معطّل'}</span>
                </span>
              </td>

              {/* Last Login */}
              <td className="py-4 px-4 text-xs text-[var(--text-3)]">
                {u.last_login ? formatDate(u.last_login, true) : 'لم يسجّل بعد'}
              </td>

              {/* Created Date */}
              <td className="py-4 px-4 text-xs text-[var(--text-3)]">
                {formatDate(u.created_at)}
              </td>

              {/* Actions Menu */}
              <td className="py-4 px-4 text-center">
                <button
                  type="button"
                  className="w-8 h-8 rounded-md bg-[var(--surface-2)] border border-[var(--glass-border)] text-[var(--text)] hover:bg-[var(--surface-3)] transition flex items-center justify-center mx-auto cursor-pointer"
                  onClick={e => {
                    e.stopPropagation()
                    if (activeMenuUser?.id === u.id) {
                      setActiveMenuUser(null)
                      setMenuCoords(null)
                      return
                    }
                    const rect = e.currentTarget.getBoundingClientRect()
                    const menuHeight = 240
                    const menuWidth = 205
                    let top = rect.bottom + 4
                    if (top + menuHeight > window.innerHeight - 10) {
                      top = Math.max(10, rect.top - menuHeight - 4)
                    }
                    const right = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, window.innerWidth - rect.right))
                    setMenuCoords({ top, right })
                    setActiveMenuUser(u)
                  }}
                  aria-label="خيارات المستخدم"
                >
                  <span className="material-symbols-outlined text-xl">more_vert</span>
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
