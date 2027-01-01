/** متى يصغر الشريط السفلي: بعد نزول 24 بكسل يصغر، وبعد صعود 12 أو عند أعلى الصفحة يرجع كاملاً */
export interface BarState { small: boolean; /** أبعد نقطة بالاتجاه الحالي، منها تُقاس المسافة */ from: number }

export function nextBarState(s: BarState, scrollTop: number, max: number): BarState {
  // الارتداد المطاطي بأول الصفحة وآخرها ليس تمريراً من المستخدم
  const y = Math.min(Math.max(scrollTop, 0), Math.max(max, 0))
  if (y < 24) return { small: false, from: y }
  if (s.small) return y < s.from - 12 ? { small: false, from: y } : { small: true, from: Math.max(s.from, y) }
  return y > s.from + 24 ? { small: true, from: y } : { small: false, from: Math.min(s.from, y) }
}
