'use client'
/** إضافة مهمة أو تذكير من لوحة التحكم، بنفس إجراءات صفحتيهما (نفس الصلاحيات والتنبيهات) */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { baghdadNow } from '@/lib/push/time'
import { saveTaskAction } from '@/app/(app)/tasks/actions'
import { createReminderAction } from '@/app/(app)/reminders/actions'

const SUGGESTIONS = ['مراجعة دائرة', 'تجديد هوية', 'تأسيس شركة', 'إطلاق وديعة']
const KINDS = [['task', 'مهمة'], ['reminder', 'تذكير']] as const
type Result = { ok: true; text: string; href: string } | { ok: false; text: string }

export default function QuickAdd() {
  const router = useRouter()
  const [kind, setKind] = useState<'task' | 'reminder'>('task')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => baghdadNow().date)
  const [time, setTime] = useState('')
  // الصفحة تبقى مفتوحة لليوم التالي: التاريخ يلحق اليوم ما دام المستخدم ما اختار غيره
  const picked = useRef(false)
  useEffect(() => {
    const sync = () => { if (!document.hidden && !picked.current) setDate(baghdadNow().date) }
    sync()
    document.addEventListener('visibilitychange', sync)
    const t = setInterval(sync, 60000)
    return () => { document.removeEventListener('visibilitychange', sync); clearInterval(t) }
  }, [])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const text = title.trim()
    if (!text || busy) return
    setBusy(true)
    setResult(null)
    try {
      const res = kind === 'task'
        ? await saveTaskAction({ title: text, task_date: date || null, task_time: date ? time || null : null })
        : await createReminderAction({ title: text, due_date: date || undefined, due_time: date ? time || undefined : undefined })
      if (!res?.success) { setResult({ ok: false, text: (res && 'error' in res && res.error) || 'تعذّر الحفظ، حاول مجدداً' }); return }
      setResult(kind === 'task' ? { ok: true, text: 'حُفظت المهمة', href: '/tasks' } : { ok: true, text: 'حُفظ التذكير', href: '/reminders' })
      setTitle('')
      setTime('')
      picked.current = false
      setDate(baghdadNow().date)
      router.refresh()
    } catch {
      setResult({ ok: false, text: 'تعذّر الحفظ، تحقق من الاتصال وحاول مجدداً' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="day-add" onSubmit={submit}>
      <div className="day-add-head">
        <h2>إضافة سريعة</h2>
        <p role="status" aria-live="polite" className={result ? (result.ok ? 'is-ok' : 'is-err') : undefined}>
          {result?.text}{result?.ok && <> <Link href={result.href} className="link">فتح</Link></>}
        </p>
      </div>
      <div className="day-kind" role="group" aria-label="النوع" data-kind={kind}>
        {KINDS.map(([id, label]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>)}
      </div>
      <input className="input day-title" value={title} maxLength={300} onChange={e => setTitle(e.target.value)} list="quick-add-list" aria-label="العنوان" placeholder={kind === 'task' ? 'مثل: تصديق وكالة بالخارجية' : 'مثل: موعد مراجعة الضريبة'} autoComplete="off" />
      <datalist id="quick-add-list">{SUGGESTIONS.map(s => <option key={s} value={s} />)}</datalist>
      <label className="day-field"><span>التاريخ</span><input type="date" value={date} onChange={e => { picked.current = true; setDate(e.target.value) }} suppressHydrationWarning /></label>
      <label className="day-field"><span>الوقت</span><input type="time" value={time} disabled={!date} onChange={e => setTime(e.target.value)} /></label>
      <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>{busy ? 'جارٍ الحفظ' : 'إضافة'}</button>
    </form>
  )
}
