/** قواعد الملفات المرفوعة — مشتركة بين المرفقات وملفات الدعاوي */

/** 4 م.ب للملف: طلبات Vercel لا تتجاوز 4.5 م.ب */
export const MAX_FILE_BYTES = 4 * 1024 * 1024
export type FileMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'

/** يتحقق من بداية الملف الفعلية (لا نثق بالنوع الذي يرسله المتصفح وحده) */
export function sniffMime(b: Uint8Array): FileMime | null {
  const at = (i: number, text: string) => b.length >= i + text.length && [...text].every((c, k) => b[i + k] === c.charCodeAt(0))
  if (at(0, '%PDF')) return 'application/pdf'
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && at(1, 'PNG\r\n\x1a\n')) return 'image/png'
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp'
  return null
}
