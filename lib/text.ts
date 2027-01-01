/** نصوص قديمة محفوظة برموز تعبيرية؛ تُزال عند العرض فقط */
export const plain = (t: string) => t.replace(/[\p{Extended_Pictographic}\u2713\u2714\uFE0F]+ ?/gu, '').trim()
