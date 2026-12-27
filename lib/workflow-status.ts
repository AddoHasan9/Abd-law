/**
 * Centralized Workflow Status System Constants & Definitions
 * ------------------------------------------------------------
 * Pure definitions, styling tokens, types, and helper functions.
 * Safe for import in Client and Server components.
 */

export type WorkflowStatusKey =
  | 'new'
  | 'in_progress'
  | 'under_review'
  | 'waiting_client'
  | 'waiting_government'
  | 'completed'
  | 'closed'
  | 'cancelled'

export interface WorkflowStatusConfig {
  key: WorkflowStatusKey
  label: string
  bg: string
  border: string
  text: string
  aliases?: string[]
}

export const WORKFLOW_STATUS_CONFIGS: Record<WorkflowStatusKey, WorkflowStatusConfig> = {
  new: {
    key: 'new',
    label: 'جديدة',
    bg: 'var(--surface-2)',
    border: 'var(--line)',
    text: 'var(--text-2)',
    aliases: ['new'],
  },
  in_progress: {
    key: 'in_progress',
    label: 'قيد التنفيذ',
    bg: 'var(--accent-soft)',
    border: 'color-mix(in srgb, var(--accent-fill) 35%, transparent)',
    text: 'var(--accent)',
    aliases: ['progress', 'in_progress', 'doing', 'قيد الإنجاز'],
  },
  under_review: {
    key: 'under_review',
    label: 'قيد المراجعة',
    bg: 'var(--accent-soft)',
    border: 'color-mix(in srgb, var(--accent-fill) 35%, transparent)',
    text: 'var(--accent)',
    aliases: ['under_review', 'review'],
  },
  waiting_client: {
    key: 'waiting_client',
    label: 'بانتظار العميل',
    bg: 'var(--accent-soft)',
    border: 'color-mix(in srgb, var(--accent-fill) 35%, transparent)',
    text: 'var(--accent)',
    aliases: ['waiting_client', 'hold', 'wait_client', 'بانتظار الإجراء'],
  },
  waiting_government: {
    key: 'waiting_government',
    label: 'بانتظار الجهات الحكومية',
    bg: 'var(--accent-soft)',
    border: 'color-mix(in srgb, var(--accent-fill) 35%, transparent)',
    text: 'var(--accent)',
    aliases: ['waiting_government', 'wait_gov'],
  },
  completed: {
    key: 'completed',
    label: 'مكتملة',
    bg: 'var(--ok-soft)',
    border: 'color-mix(in srgb, var(--ok-fill) 35%, transparent)',
    text: 'var(--ok)',
    aliases: ['completed', 'done', 'established', 'منجزة'],
  },
  closed: {
    key: 'closed',
    label: 'مغلقة',
    bg: 'var(--surface-2)',
    border: 'var(--line)',
    text: 'var(--text-2)',
    aliases: ['closed'],
  },
  cancelled: {
    key: 'cancelled',
    label: 'ملغاة',
    bg: 'var(--bad-soft)',
    border: 'color-mix(in srgb, var(--bad-fill) 35%, transparent)',
    text: 'var(--bad)',
    aliases: ['cancelled', 'rejected'],
  },
}

export const WORKFLOW_STATUS_LIST: WorkflowStatusConfig[] = Object.values(WORKFLOW_STATUS_CONFIGS)

/** Normalizes raw status string to one of the 8 canonical WorkflowStatusKey */
export function normalizeWorkflowStatus(rawStatus?: string | null): WorkflowStatusKey {
  if (!rawStatus) return 'new'
  const cleaned = rawStatus.trim().toLowerCase()
  for (const config of WORKFLOW_STATUS_LIST) {
    if (config.key === cleaned) return config.key
    if (config.aliases && config.aliases.includes(cleaned)) return config.key
  }
  return 'new'
}

export function getWorkflowStatusConfig(statusKey?: string | null): WorkflowStatusConfig {
  const canonicalKey = normalizeWorkflowStatus(statusKey)
  return WORKFLOW_STATUS_CONFIGS[canonicalKey]
}

export interface StatusUpdatePayload {
  entityId: string
  entityType?: 'company' | 'transaction'
  companyId?: string | null
  fromStatus: string
  toStatus: WorkflowStatusKey
  actorName?: string
  notes?: string | null
  reasons?: string[] | string | null
}

export interface AuditLogItem {
  id: string
  user: string
  date: string
  time: string
  previousStatus: string
  newStatus: string
  entityType: string
  entityId: string
  notesOrReasons?: string | null
  created_at: string
}
