import { PageHeader } from '@/components/ui/PageHeader'
import { NudgeButton } from '@/components/notices/NudgeHost'
import MySpace from '@/components/me/MySpace'
import { getProfile } from '@/lib/data/session'
import { loadMySpace } from '@/lib/data/my-space'
import { getNotificationsAction } from '../notifications/actions'
import { sentNoticesAction } from '../notifications/notice-actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'مساحتي — مكتب المحامي عبدالحسن الخزرجي' }

export default async function MyPage() {
  const me = (await getProfile())! // التخطيط يحوّل غير المسجّل إلى صفحة الدخول
  const [space, received, sent] = await Promise.all([
    loadMySpace(me.id, me.role === 'super_admin' || me.role === 'manager'),
    getNotificationsAction(),
    sentNoticesAction(),
  ])
  return (
    <div className="view">
      <PageHeader icon="person" title="مساحتي" subtitle={`${me.name} — مهامك ودعاويك وتنبيهات زملائك`} actions={<NudgeButton className="btn btn-primary" />} />
      <MySpace space={space} received={received.data.filter(n => n.sender_id)} sent={sent} officeFirst={me.role === 'manager'} />
    </div>
  )
}
