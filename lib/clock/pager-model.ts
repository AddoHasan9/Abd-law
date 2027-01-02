/** حساب التنقل بين أشكال الساعة بالسحب: دائري بلا بداية ولا نهاية */
export const wrap = (i: number, n: number) => ((i % n) + n) % n

/** بُعد الشكل i عن الموضع الحالي بأقصر طريق (بين ‎-n/2‎ و ‎n/2‎) */
export const offsetOf = (i: number, pos: number, n: number) => wrap(i - pos + n / 2, n) - n / 2

/** أين يستقر بعد رفع الإصبع: الموضع + زخم السحبة، وبحد أقصى شكل واحد عن نقطة البداية */
export const settle = (pos: number, velocity: number, from: number) =>
  Math.round(Math.max(from - 1, Math.min(from + 1, pos + velocity * 260)))
