'use client'

/** إضافة مستخدم أو تعديله */
import type { Dispatch, SetStateAction } from 'react'
import { Icon } from '@/components/ui/Icon'
import type { ProfileWithStats } from '@/lib/data/profiles'
import type { UserRole } from '@/types/database'

interface Props {
  setIsAddModalOpen: Dispatch<SetStateAction<boolean>>
  editingUser: ProfileWithStats | null
  handleSaveUser: (e: React.FormEvent) => Promise<void>
  email: string
  setEmail: Dispatch<SetStateAction<string>>
  initialPassword: string
  setInitialPassword: Dispatch<SetStateAction<string>>
  name: string
  setName: Dispatch<SetStateAction<string>>
  role: UserRole
  setRole: Dispatch<SetStateAction<UserRole>>
  protectedUser: (u: ProfileWithStats) => boolean
  isSuperAdmin: boolean
  dept: string
  setDept: Dispatch<SetStateAction<string>>
  phone: string
  setPhone: Dispatch<SetStateAction<string>>
  active: boolean
  setActive: Dispatch<SetStateAction<boolean>>
  loading: boolean
}

export default function UserFormModal({ setIsAddModalOpen, editingUser, handleSaveUser, email, setEmail, initialPassword, setInitialPassword, name, setName, role, setRole, protectedUser, isSuperAdmin, dept, setDept, phone, setPhone, active, setActive, loading }: Props) {
  return (
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={() => setIsAddModalOpen(false)} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': 'var(--modal-md, 580px)' } as React.CSSProperties}>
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
            <Icon name="user" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700 }}>
              {editingUser ? 'تعديل بيانات وصلاحيات المستخدم' : 'إضافة مستخدم جديد وتحديد الصلاحيات'}
            </h3>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>
              إدارة حسابات فريق العمل ورتب الأمان بالنظام
            </span>
          </div>
          <button type="button" onClick={() => setIsAddModalOpen(false)} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        <form onSubmit={handleSaveUser} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' }}>
            {/* User ID (Read-only if editing) */}
            {editingUser && (
              <div className="field">
                <label>معرف المستخدم (User ID - قراءة فقط)</label>
                <input
                  type="text"
                  disabled
                  value={editingUser.id}
                  className="input num font-mono opacity-70"
                />
              </div>
            )}

            {/* Email (Read-only if editing) */}
            <div className="field">
              <label>البريد الإلكتروني (حساب الدخول) *</label>
              <input
                type="email"
                required
                disabled={!!editingUser}
                placeholder="name@khazraji-law.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="input font-medium"
                dir="ltr"
              />
            </div>

            {!editingUser && <div className="field">
              <label htmlFor="initial-password">كلمة مرور حساب الدخول (12 حرفاً على الأقل) *</label>
              <input id="initial-password" type="password" autoComplete="new-password" required minLength={12}
                value={initialPassword} onChange={e => setInitialPassword(e.target.value)} className="input" dir="ltr" />
            </div>}
            {/* Full Name */}
            <div className="field">
              <label>الاسم الكامل *</label>
              <input
                type="text"
                required
                placeholder="مثال: أحمد الخزرجي"
                value={name}
                onChange={e => setName(e.target.value)}
                className="input font-medium"
              />
            </div>

            {/* Role & Dept Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="field">
                <label>الدور الوظيفي والرتبة *</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as UserRole)}
                  disabled={!!editingUser && protectedUser(editingUser)}
                  className="input font-medium"
                >
                  {isSuperAdmin && <option value="super_admin">Super Admin (مدير النظام الأعلى)</option>}
                  <option value="admin">Admin (مدير النظام)</option>
                  <option value="manager">Manager (مدير)</option>
                  <option value="lawyer">Lawyer (محامي)</option>
                  <option value="staff">Staff (موظف)</option>
                </select>
              </div>

              <div className="field">
                <label>القسم</label>
                <input
                  type="text"
                  placeholder="مثال: قسم تأسيس الشركات"
                  value={dept}
                  onChange={e => setDept(e.target.value)}
                  className="input"
                />
              </div>
            </div>

            {/* Phone */}
            <div className="field">
              <label>رقم الهاتف</label>
              <input
                type="text"
                placeholder="07700000000"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="input num"
              />
            </div>

            {/* Active Toggle */}
            <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text)]">حالة الحساب (Active / Inactive)</span>
              <input
                type="checkbox"
                checked={active}
                onChange={e => setActive(e.target.checked)}
                className="w-5 h-5 cursor-pointer accent-[var(--accent)]"
              />
            </div>
          </div>

          <div className="modal-foot">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="btn btn-ghost"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? 'جاري الحفظ...' : editingUser ? 'تحديث البروفايل' : 'إكمال وتفعيل الحساب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
