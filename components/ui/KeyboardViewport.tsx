'use client'

/**
 * الصفحة ثابتة والتمرير داخل المحتوى فقط، فأي تمرير للنافذة نفسها يُرجَع للصفر.
 * الاستثناء: كيبورد الهاتف. الآيفون يمرّر النافذة ليُظهر الحقل؛ إرجاعها وقتها يدخل معه بحلقة (الصفحة تصعد وتنزل وحدها).
 * أثناء الكيبورد: نترك تمرير المتصفح، ونحصر النافذة المنبثقة بالجزء الظاهر فوقه (--kb-top / --kb-h).
 */
import { useEffect } from 'react'

const isTyping = () => {
  const el = document.activeElement
  return el instanceof HTMLElement && (el.isContentEditable || el.matches('textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file])'))
}

export function KeyboardViewport() {
  useEffect(() => {
    const root = document.documentElement, vv = window.visualViewport
    const touch = window.matchMedia('(pointer: coarse)')
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const keyboardOpen = () => !!vv && touch.matches && isTyping() && vv.scale < 1.05 && window.innerHeight - vv.height > 120
    const resetScroll = () => {
      if ((touch.matches && isTyping()) || (!window.scrollX && !window.scrollY)) return
      window.scrollTo(0, 0)
    }
    // الحقل يبقى ظاهراً داخل النافذة بعد أن صغرت
    const revealField = () => {
      const field = document.activeElement as HTMLElement | null
      const body = field?.closest<HTMLElement>('.modal-body')
      if (!field || !body) return
      const f = field.getBoundingClientRect(), b = body.getBoundingClientRect()
      if (f.top < b.top + 32 || f.bottom > b.bottom - 16) body.scrollTop += f.top - b.top - Math.min(64, b.height / 4)
    }
    const apply = () => {
      const open = keyboardOpen(), was = root.classList.contains('kb-open')
      if (open && vv) {
        root.style.setProperty('--kb-top', `${Math.round(vv.offsetTop)}px`)
        root.style.setProperty('--kb-h', `${Math.round(vv.height)}px`)
      }
      if (open !== was) root.classList.toggle('kb-open', open)
      if (open && !was) requestAnimationFrame(revealField)
      if (!open) resetScroll()
    }
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(apply) }
    const onFocusIn = () => { update(); if (root.classList.contains('kb-open')) requestAnimationFrame(revealField) }
    // الانتقال من حقل إلى حقل يمر بـ focusout أولاً: ننتظر قليلاً قبل اعتبار الكيبورد مغلقاً
    const onFocusOut = () => { clearTimeout(timer); timer = setTimeout(update, 120) }

    resetScroll()
    window.addEventListener('scroll', resetScroll, { passive: true })
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      window.removeEventListener('scroll', resetScroll)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
      root.classList.remove('kb-open')
    }
  }, [])
  return null
}
