'use client'
import { useEffect, useState } from 'react'
import { nudgePeopleAction } from '@/app/(app)/notifications/notice-actions'
import { firstName, type NudgePerson } from '@/lib/notices/model'
import { Icon } from '@/components/ui/Icon'

// القائمة لا تتغير أثناء العمل: طلب واحد لكل فتح للموقع، لا لكل نموذج
let cached: Promise<NudgePerson[]> | null = null
const load = () => (cached ??= nudgePeopleAction().catch(() => { cached = null; return [] }))

/** null = جارٍ التحميل */
export function usePeople(): NudgePerson[] | null {
  const [people, setPeople] = useState<NudgePerson[] | null>(null)
  useEffect(() => { let on = true; void load().then(p => { if (on) setPeople(p) }); return () => { on = false } }, [])
  return people
}

export const initial = (name: string) => firstName(name).slice(0, 1)

/** اختيار الزملاء: أسماء تُضغط، و«الكل» إذا كانوا أكثر من واحد */
export function PeoplePicker({ people, to, onChange }: { people: NudgePerson[]; to: string[]; onChange: (to: string[]) => void }) {
  const all = to.length === people.length
  return (
    <div className="nz-people" role="group" aria-label="الزملاء">
      {people.map(p => {
        const on = to.includes(p.id)
        return (
          <button key={p.id} type="button" aria-pressed={on} className={`nz-person${on ? ' is-on' : ''}`} title={p.name} onClick={() => onChange(on ? to.filter(x => x !== p.id) : [...to, p.id])}>
            <span className="nz-av" aria-hidden>{on ? <Icon name="tick" /> : initial(p.name)}</span>{firstName(p.name)}
          </button>
        )
      })}
      {people.length > 1 && <button type="button" aria-pressed={all} className={`nz-person${all ? ' is-on' : ''}`} onClick={() => onChange(all ? [] : people.map(p => p.id))}><span className="nz-av" aria-hidden>{all ? <Icon name="tick" /> : people.length}</span>الكل</button>}
    </div>
  )
}

export function PhoneHint({ people, to }: { people: NudgePerson[]; to: string[] }) {
  const without = people.filter(p => to.includes(p.id) && !p.hasPhone).map(p => firstName(p.name))
  return without.length ? <p className="tk-hint">{without.join(' و')} ما مفعّل إشعارات الهاتف: يشوف التنبيه أول ما يفتح الموقع.</p> : null
}
