/**
 * علامة «تم» الموحدة بكل الموقع: قرص متدرّج وعلامة صح تُرسم أمامك.
 * SVG واحد حتى تبقى العلامة بالمركز تماماً؛ أيقونة الخط كانت تنزاح يميناً وأسفل على الآيفون.
 * تملأ حاويتها، فالحجم من الحاوية.
 */
export function DoneMark({ delay = 0 }: { delay?: number }) {
  return (
    <svg className="done-mark" viewBox="0 0 24 24" aria-hidden style={{ '--dm': `${delay}ms` } as React.CSSProperties}>
      <circle cx="12" cy="12" r="12" />
      <path d="M7 12.4l3.4 3.4L17.2 9" pathLength={1} />
    </svg>
  )
}
