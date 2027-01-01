import { createAdminClient } from '@/lib/supabase/server'
import { baghdadDay } from '@/lib/date'
import { addDays } from '@/lib/cases/model'

export interface MyTask { id: string; title: string; agency: string | null; task_date: string | null; task_time: string | null; priority: string; is_private: boolean }
export interface MyCase { id: string; title: string; court: string | null; next: string | null; time: string | null; who?: string | null }
export interface OfficeMember { id: string; name: string; cases: number; transactions: number; tasks: number; late: number }
export interface OfficeLate { id: string; title: string; task_date: string; who: string; whoId: string }
export interface MySpace {
  today: string
  tasks: MyTask[]
  cases: MyCase[]
  transactions: number
  /** نظرة المكتب: للوالد (مدير العمليات) ولمدير النظام الأعلى فقط */
  office: { late: OfficeLate[]; sessions: MyCase[]; team: OfficeMember[] } | null
}

interface CaseRow { id: string; subject: string; opponent_name: string | null; case_type: string; court: string | null; assignee_id: string | null; sessions: { session_date: string; session_time: string | null; result: string | null }[] }
const TX_CLOSED = '(done,completed,closed,cancelled,rejected)'

/** الجلسة المفتوحة (بلا نتيجة) الأقرب، والمتأخرة عن تسجيل نتيجتها تبقى أولاً */
function toMyCase(c: CaseRow, who?: string): MyCase {
  const open = c.sessions.filter(s => !s.result).sort((a, b) => a.session_date.localeCompare(b.session_date))[0]
  return { id: c.id, title: c.case_type === 'labor' && c.opponent_name ? c.opponent_name : c.subject, court: c.court, next: open?.session_date || null, time: open?.session_time || null, who }
}
const bySession = (a: MyCase, b: MyCase) => (a.next || '9999').localeCompare(b.next || '9999')

export async function loadMySpace(userId: string, withOffice: boolean): Promise<MySpace> {
  const admin = createAdminClient(), today = baghdadDay()
  const caseCols = 'id, subject, opponent_name, case_type, court, assignee_id, sessions:case_sessions(session_date, session_time, result)'
  const taskCols = 'id, title, agency, task_date, task_time, priority, is_private, assignee_id'
  const openCases = admin.from('cases').select(caseCols).in('status', ['active', 'suspended']).limit(300)
  // المكتب: المهام الخاصة لا تدخل في أي عدد أو قائمة، حتى للمدير
  const openTasks = admin.from('tasks').select(taskCols).neq('status', 'done').order('task_date', { ascending: true, nullsFirst: false }).limit(300)
  const openTx = admin.from('transactions').select('lawyer_id').not('lawyer_id', 'is', null).not('status', 'in', TX_CLOSED).limit(1000)
  const [cases, tasks, tx, people] = await Promise.all([
    withOffice ? openCases : openCases.eq('assignee_id', userId),
    withOffice ? openTasks.or(`is_private.eq.false,owner_id.eq.${userId}`) : openTasks.eq('assignee_id', userId),
    withOffice ? openTx : openTx.eq('lawyer_id', userId),
    withOffice ? admin.from('profiles').select('id, name').eq('active', true).order('name') : Promise.resolve({ data: [] as { id: string; name: string }[], error: null }),
  ])
  const failed = cases.error || tasks.error || tx.error || people.error
  if (failed) throw new Error(failed.message)
  const caseRows = cases.data as unknown as CaseRow[], taskRows = tasks.data as (MyTask & { assignee_id: string | null })[]
  const lawyers = (tx.data || []).map(t => t.lawyer_id as string)
  const team = people.data || [], name = new Map(team.map(p => [p.id, p.name.split(' ')[0]]))
  const shared = taskRows.filter(t => !t.is_private)
  const week = addDays(today, 7)
  return {
    today,
    tasks: taskRows.filter(t => t.assignee_id === userId),
    cases: caseRows.filter(c => c.assignee_id === userId).map(c => toMyCase(c)).sort(bySession),
    transactions: lawyers.filter(id => id === userId).length,
    office: withOffice ? {
      late: shared.filter(t => t.task_date && t.task_date < today && t.assignee_id).map(t => ({ id: t.id, title: t.title, task_date: t.task_date!, who: name.get(t.assignee_id!) || '—', whoId: t.assignee_id! })),
      sessions: caseRows.map(c => toMyCase(c, name.get(c.assignee_id || '') || 'بلا مسؤول')).filter(c => c.next && c.next <= week).sort(bySession),
      team: team.map(p => ({
        id: p.id, name: p.name, cases: caseRows.filter(c => c.assignee_id === p.id).length, transactions: lawyers.filter(id => id === p.id).length,
        tasks: shared.filter(t => t.assignee_id === p.id).length, late: shared.filter(t => t.assignee_id === p.id && t.task_date && t.task_date < today).length,
      })),
    } : null,
  }
}
