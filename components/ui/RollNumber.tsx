/** رقم تدور خاناته إلى قيمتها عند ظهوره، وتدور للقيمة الجديدة عند تغيّره. CSS فقط */
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export function RollNumber({ value, className = '' }: { value: number; className?: string }) {
  const chars = [...value.toLocaleString('en-US')]
  return (
    <span className={`roll ${className}`}>
      <span className="sr-only">{value.toLocaleString('en-US')}</span>
      {chars.map((c, i) => {
        const place = chars.length - i // المفتاح من اليمين: تبقى خانة الآحاد نفسها إذا زاد عدد الخانات
        return /\d/.test(c)
          ? <span key={place} className="roll-col" aria-hidden style={{ '--d': Number(c), '--i': i } as React.CSSProperties}>{DIGITS.map(d => <i key={d}>{d}</i>)}</span>
          : <span key={place} aria-hidden>{c}</span>
      })}
    </span>
  )
}
