'use client'

/** رمز دخول جديد لمن نسي رمزه. الرموز محفوظة مشفّرة ولا تُقرأ، فيُعطى رمزاً جديداً يظهر هنا وقت الحفظ فقط */
import { useState } from 'react'
import { toast } from 'sonner'
import { Icon } from '@/components/ui/Icon'
import { Portal } from '@/components/ui/Portal'
import { newPassword } from '@/lib/auth/new-password'
import type { ProfileWithStats } from '@/lib/data/profiles'

interface Props {
  user: ProfileWithStats
  /** يرجع نص الخطأ، أو null إذا حُفظ */
  onSave: (user: ProfileWithStats, password: string) => Promise<string | null>
  onClose: () => void
}

export default function ResetPasswordModal({ user, onSave, onClose }: Props) {
  const [password, setPassword] = useState(newPassword)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const err = await onSave(user, password).catch(() => 'تعذر الاتصال، حاول مرة ثانية')
    setBusy(false)
    if (err) setError(err)
    else setSaved(true)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(password); toast.success('نُسخ الرمز') }
    catch { toast.error('تعذر النسخ، حدد الرمز وانسخه يدوياً') }
  }

  return (
    <Portal>
      <div id="modal-root" className="on">
        <div className="modal-veil" onClick={saved ? undefined : onClose} role="presentation" aria-hidden="true" />
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pw-h" style={{ '--modal-max-w': '480px' } as React.CSSProperties}>
          <div className="modal-head">
            <div className="tk-head-ic"><Icon name="key" /></div>
            <h3 id="pw-h">{saved ? `رمز ${user.name} الجديد` : `رمز دخول جديد لـ ${user.name}`}</h3>
            <button type="button" onClick={onClose} className="icon-btn" aria-label="إغلاق"><Icon name="x" /></button>
          </div>
          <form onSubmit={submit}>
            <div className="modal-body tk-body">
              {error && <div className="login-err">{error}</div>}
              {saved ? (
                <>
                  <output className="pw-show num" dir="ltr">{password}</output>
                  <p className="tk-hint">انسخ الرمز وأعطه للمستخدم الآن. بعد إغلاق النافذة لا يظهر مرة ثانية، وإذا نسيه تسوي له رمز جديد من هنا.</p>
                </>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="pw-new">الرمز الجديد</label>
                    <div className="pw-row">
                      <input id="pw-new" className="input num" dir="ltr" value={password} minLength={12} required autoComplete="off" spellCheck={false} onChange={e => setPassword(e.target.value)} />
                      <button type="button" className="btn btn-ghost" onClick={() => setPassword(newPassword())}>رمز آخر</button>
                    </div>
                  </div>
                  <p className="tk-hint">يحل محل رمزه الحالي. الرمز القديم محفوظ بشكل مشفّر ولا يمكن عرضه لأي أحد. أقل طول 12 حرفاً.</p>
                </>
              )}
            </div>
            <div className="modal-foot">
              {saved
                ? <><button type="button" className="btn btn-primary" onClick={copy}>نسخ الرمز</button><button type="button" className="btn btn-ghost" onClick={onClose}>إغلاق</button></>
                : <><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ' : 'حفظ الرمز'}</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></>}
            </div>
          </form>
        </div>
      </div>
    </Portal>
  )
}
