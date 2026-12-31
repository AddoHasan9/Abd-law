'use client'

/** تعيين كلمة مرور جديدة */
import type { Dispatch, SetStateAction } from 'react'
import { Icon } from '@/components/ui/Icon'
import type { ProfileWithStats } from '@/lib/data/profiles'

interface Props {
  setResetPassUser: Dispatch<SetStateAction<ProfileWithStats | null>>
  resetPassUser: ProfileWithStats
  handleResetPassword: (e: React.FormEvent) => Promise<void>
  newPassword: string
  setNewPassword: Dispatch<SetStateAction<string>>
  loading: boolean
}

export default function ResetPasswordModal({ setResetPassUser, resetPassUser, handleResetPassword, newPassword, setNewPassword, loading }: Props) {
  return (
    <div id="modal-root" className="on">
      <div className="modal-veil" onClick={() => setResetPassUser(null)} role="presentation" aria-hidden="true" />
      <div className="modal" style={{ '--modal-max-w': 'var(--modal-sm, 480px)' } as React.CSSProperties}>
        <div className="modal-head">
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--r-sm)',
              background: 'var(--surface-2)',
              color: 'var(--text-2)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Icon name="key" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 'var(--fs-4)', fontWeight: 700 }}>إعادة ضبط كلمة المرور</h3>
            <span style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)' }}>تحديث كلمة المرور لحساب {resetPassUser.name}</span>
          </div>
          <button type="button" onClick={() => setResetPassUser(null)} className="icon-btn" aria-label="إغلاق">
            <Icon name="x" />
          </button>
        </div>

        <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' }}>
            <p className="text-xs text-[var(--text-2)] leading-relaxed m-0">
              أنت تقوم بإعادة ضبط كلمة المرور للحساب: <strong className="text-[var(--text)]">{resetPassUser.name}</strong> ({resetPassUser.email})
            </p>

            <div className="field">
              <label>كلمة المرور الجديدة</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                minLength={12}
                autoComplete="new-password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="input num"
              />
            </div>
          </div>

          <div className="modal-foot">
            <button
              type="button"
              onClick={() => setResetPassUser(null)}
              className="btn btn-ghost"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? 'جاري الضبط...' : 'تحديث كلمة المرور'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
