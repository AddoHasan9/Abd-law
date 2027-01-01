'use client'
/** «مساء الخير، منتظر»: التحية حسب ساعة بغداد واسم صاحب الحساب */
import { useEffect, useState } from 'react'
import { usePermissions } from '@/lib/context/UserRoleContext'
import { firstName } from '@/lib/notices/model'
import { baghdadNow } from '@/lib/push/time'

export default function Greeting() {
  const { profile } = usePermissions()
  const [hello, setHello] = useState('')
  useEffect(() => {
    const update = () => { const h = Number(baghdadNow().time.slice(0, 2)); setHello(h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير') }
    update()
    const t = setInterval(update, 60000)
    return () => clearInterval(t)
  }, [])
  const name = firstName(profile?.name)
  return <h1 className="day-hello">{hello || '\u00A0'}{hello && name && <>، <b>{name}</b></>}</h1>
}
