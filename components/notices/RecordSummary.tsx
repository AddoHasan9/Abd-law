import { Icon } from '@/components/ui/Icon'
import { RECORD_ICONS, type RecordCard } from '@/lib/notices/model'

/** تفاصيل المعاملة كما يراها الزميل: القسم، الاسم، وأهم المعلومات */
export function RecordSummary({ card }: { card: Pick<RecordCard, 'kind' | 'section' | 'name' | 'facts'> }) {
  return (
    <div className="nz-record">
      <span className="nz-ico" aria-hidden><Icon name={RECORD_ICONS[card.kind] || 'brief'} /></span>
      <div className="nz-rtext">
        <small>{card.section}</small>
        <b>{card.name}</b>
        {card.facts.length > 0 && <ul>{card.facts.map(f => <li key={f}>{f}</li>)}</ul>}
      </div>
    </div>
  )
}
