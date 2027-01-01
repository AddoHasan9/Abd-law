'use client'
/** إضافة مهمة أو تذكير من لوحة التحكم، بنفس إجراءات صفحتيهما (نفس الصلاحيات والتنبيهات) */
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { baghdadNow } from '@/lib/push/time'
import { saveTaskAction } from '@/app/(app)/tasks/actions'
import { createReminderAction } from '@/app/(app)/reminders/actions'

const SUGGESTIONS = ['مراجعة دائرة', 'تجديد هوية', 'تأسيس شركة', 'إطلاق وديعة']
type Result = { ok: true; text: string; href: string } | { ok: false; text: string }

export default function QuickAdd() {
  const router = useRouter()
  const [kind, setKind] = useState<'task' | 'reminder'>('task')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => baghdadNow().date)
  const [time, setTime] = useState('')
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
      <input className="input" value={title} maxLength={300} onChange={e => setTitle(e.target.value)} list="quick-add-list" aria-label="العنوان" placeholder={kind === 'task' ? 'عنوان المهمة، مثل: تصديق وكالة بالخارجية' : 'عنوان التذكير، مثل: موعد مراجعة الضريبة'} autoComplete="off" />
      <datalist id="quick-add-list">{SUGGESTIONS.map(s => <option key={s} value={s} />)}</datalist>
      <div className="day-add-row">
        <select className="input" aria-label="النوع" value={kind} onChange={e => setKind(e.target.value as typeof kind)}>
          <option value="task">مهمة</option>
          <option value="reminder">تذكير</option>
        </select>
        <input className="input" type="date" aria-label="التاريخ" value={date} onChange={e => setDate(e.target.value)} suppressHydrationWarning />
        <input className="input" type="time" aria-label="الوقت (اختياري)" value={time} disabled={!date} onChange={e => setTime(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>{busy ? 'جارٍ الحفظ' : 'إضافة'}</button>
      </div>
    </form>
  )
}
