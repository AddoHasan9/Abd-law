/** رمز دخول عشوائي سهل الإملاء: ثلاث مجموعات بلا أحرف متشابهة (0/o، 1/l/i) */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz', DIGITS = '23456789'

export function newPassword(random: (max: number) => number = n => {
  // رفض القيم الزائدة حتى تتساوى احتمالات كل الأحرف
  const limit = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1)
  do crypto.getRandomValues(buf); while (buf[0] >= limit)
  return buf[0] % n
}): string {
  const pick = (set: string, n: number) => Array.from({ length: n }, () => set[random(set.length)]).join('')
  return [pick(LETTERS, 4), pick(DIGITS, 4), pick(LETTERS, 4)].join('-')
}
