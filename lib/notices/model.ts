/** الإشعارات الموجّهة بين الزملاء — أنواع وقواعد مشتركة بين الخادم والواجهة */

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
}

export interface NoticeRecipient { id: string; name: string; devices: number; read: boolean; acked_at: string | null; done_at: string | null }
/** رسالة أرسلتها: مرة واحدة ولو كانت لعدة أشخاص */
export interface SentNotice { batch: string; title: string; description: string | null; link_url: string | null; created_at: string; urgent: boolean; to: NoticeRecipient[] }

export interface NudgePerson { id: string; name: string; hasPhone: boolean }
export interface NudgeInput { to: string[]; message: string; subject?: string; url?: string; urgent?: boolean }

export const MESSAGE_MAX = 500

/** رابط داخلي فقط: يمنع إرسال رابط خارجي باسم زميل */
export const safeLink = (url?: string | null) => (url && /^\/(?![/\\])/.test(url) ? url.slice(0, 300) : null)

/** العاجل يبقى ظاهراً حتى «استلمت» */
export const needsAck = (n: Pick<Notice, 'urgent' | 'acked_at' | 'sender_id'>) => n.urgent && !n.acked_at && !!n.sender_id

const fmtStamp = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Baghdad' })
/** وقت بغداد دائماً: نفس النص من الخادم والمتصفح */
export const noticeTime = (iso: string) => fmtStamp.format(new Date(iso))

export function recipientState(r: NoticeRecipient): { label: string; tone: 'ok' | 'work' | 'neutral' } {
  if (r.done_at) return { label: 'خلّصها', tone: 'ok' }
  if (r.acked_at) return { label: 'استلمها', tone: 'ok' }
  if (r.read) return { label: 'قرأها', tone: 'work' }
  return { label: r.devices > 0 ? 'وصلت هاتفه' : 'بانتظار فتح الموقع', tone: 'neutral' }
}

/** من يُبلَّغ عند التكليف: المسؤول الجديد فقط، وليس من كلّف نفسه ولا من لم يتغيّر */
export const newAssignee = (next: string | null | undefined, prev: string | null | undefined, actor: string) =>
  (next && next !== prev && next !== actor ? next : null)
