/**
 * موضع قائمة عائمة (position: fixed) بجانب زرها، ودائماً كاملة داخل الشاشة.
 * الموقع مكبّر قليلاً على الحاسبة (zoom)، فأبعاد الشاشة والزر بوحدة وموضع القائمة بوحدة أخرى؛
 * نقيس النسبة من غلاف التطبيق نفسه بدل رقم ثابت.
 */
export interface MenuPosition { top: number; left: number }

export function placeMenu(button: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>, screen: { left: number; top: number; width: number; height: number }, scale: number, menu: { width: number; height: number }, align: 'start' | 'center' = 'start'): MenuPosition {
  const gap = 6, edge = 8
  const px = (v: number) => v / scale
  const b = { top: px(button.top - screen.top), bottom: px(button.bottom - screen.top), left: px(button.left - screen.left), right: px(button.right - screen.left) }
  const w = px(screen.width), h = px(screen.height)
  const clamp = (v: number, max: number) => Math.round(Math.max(edge, Math.min(v, max - edge)))
  const below = b.bottom + gap
  const top = below + menu.height <= h - edge ? below : b.top - gap - menu.height
  const left = align === 'center' ? (b.left + b.right - menu.width) / 2 : b.right - menu.width
  return { top: clamp(top, h - menu.height), left: clamp(left, w - menu.width) }
}

export function anchorMenu(button: HTMLElement, menu: { width: number; height: number }, align?: 'start' | 'center'): MenuPosition {
  const app = document.getElementById('app')
  const box = app?.getBoundingClientRect()
  const scale = app && box && app.offsetWidth ? box.width / app.offsetWidth : 1
  const screen = { left: 0, top: 0, width: box?.width || window.innerWidth, height: box?.height || window.innerHeight }
  return placeMenu(button.getBoundingClientRect(), screen, scale, menu, align)
}
