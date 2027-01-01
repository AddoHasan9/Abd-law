'use client'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'

/**
 * يفتح سجلاً من رابط التنبيه (مثل ‎?open=<id>)، حتى لو كانت الصفحة مفتوحة أصلاً.
 * ينتظر وصول القائمة، ثم يزيل المعامل حتى لا يُفتح مرة ثانية عند التحديث.
 */
export function useOpenParam<T extends { id: string }>(list: T[], open: (item: T) => void, key = 'open') {
  const id = useSearchParams().get(key)
  const fn = useRef(open)
  fn.current = open
  const item = id ? list.find(x => x.id === id) : undefined
  useEffect(() => {
    if (!item) return
    const url = new URL(window.location.href)
    url.searchParams.delete(key)
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    fn.current(item)
    // يُفتح مرة واحدة لكل معرّف، لا عند كل تحديث للقائمة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, key])
}
