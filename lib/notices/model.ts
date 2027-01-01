/** تنبيه الزملاء — أنواع وقواعد مشتركة بين الخادم والواجهة */
import type { IconName } from '@/components/ui/Icon'

/** كل تنبيه مربوط بمعاملة موجودة: المستلم يرى تفاصيلها ويفتحها بضغطة */
export const RECORD_ICONS = {
  case: 'gavel', formation: 'build', llc: 'badge', tx: 'brief', id: 'idcard', tax: 'scale', deposit: 'vault', clearance: 'shield', fs: 'doc', task: 'tasks',
} as const satisfies Record<string, IconName>
export type RecordKind = keyof typeof RECORD_ICONS
export interface RecordRef { kind: RecordKind; id: string }
export const isRecordRef = (r: unknown): r is RecordRef =>
  !!r && typeof r === 'object' && Object.hasOwn(RECORD_ICONS, String((r as RecordRef).kind)) && /^[0-9a-f-]{36}$/i.test(String((r as RecordRef).id))

/** ما يراه الزميل: القسم، واسم الشركة أو الخصم، وأهم التفاصيل (تُقرأ من المعاملة وقت الإرسال) */
export interface RecordCard extends RecordRef { section: string; name: string; facts: string[]; url: string }
/** المحفوظ مع التنبيه: البطاقة + ملاحظة المرسل إن كتبها */
export type NoticeRecord = RecordCard & { note?: string | null; assigned?: boolean }

export interface Notice {
  id: string
  title: string
  description: string | null
  link_url: string | null
  created_at: string
  urgent: boolean
  is_read: boolean
  sender_id: string | null
  sender_name: string | null
  acked_at: string | null
  done_at: string | null
  record: NoticeRecord | null
}

export interface NoticeRecipient { id: string; name: string; devices: number; read: boolean; acked_at: string | null; done_at: string | null }
/** رسالة أرسلتها: مرة واحدة ولو كانت لعدة أشخاص */
export interface SentNotice { batch: string; title: string; description: string | null; link_url: string | null; created_at: string; urgent: boolean; record: NoticeRecord | null; to: NoticeRecipient[] }

export interface NudgePerson { id: string; name: string; hasPhone: boolean }
/** معاملة أو رسالة: يلزم واحد منهما على الأقل */
export interface NudgeInput { to: string[]; message?: string; record?: RecordRef | null; urgent?: boolean }

export const MESSAGE_MAX = 500

/** رابط داخلي فقط: يمنع إرسال رابط خارجي باسم زميل */
export const safeLink = (url?: string | null) => (url && /^\/(?![/\\])/.test(url) ? url.slice(0, 300) : null)

/** المربوط بمعاملة، والعاجل: يبقيان ظاهرين حتى «استلمت» */
export const needsAck = (n: { urgent?: boolean; acked_at?: string | null; sender_id?: string | null; record?: unknown }) =>
  !!n.sender_id && !n.acked_at && (!!n.urgent || !!n.record)

const fmtStamp = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Baghdad' })
/** وقت بغداد دائماً: نفس النص من الخادم والمتصفح */
export const noticeTime = (iso: string) => fmtStamp.format(new Date(iso))
export const firstName = (n?: string | null) => (n || '').trim().split(/\s+/)[0] || ''

export function recipientState(r: NoticeRecipient): { label: string; tone: 'ok' | 'work' | 'neutral' } {
  if (r.done_at) return { label: 'خلّصها', tone: 'ok' }
  if (r.acked_at) return { label: 'استلمها', tone: 'ok' }
  if (r.read) return { label: 'قرأها', tone: 'work' }
  return { label: r.devices > 0 ? 'وصلت هاتفه' : 'بانتظار فتح الموقع', tone: 'neutral' }
}

/** من يُبلَّغ عند التكليف: المسؤول الجديد فقط، وليس من كلّف نفسه ولا من لم يتغيّر */
export const newAssignee = (next: string | null | undefined, prev: string | null | undefined, actor: string) =>
  (next && next !== prev && next !== actor ? next : null)

/** نص إشعار الهاتف: ملاحظة المرسل أولاً ثم التفاصيل */
export const pushText = (r: NoticeRecord) => [r.note, [r.section, ...r.facts].join(' · ')].filter(Boolean).join('\n')
