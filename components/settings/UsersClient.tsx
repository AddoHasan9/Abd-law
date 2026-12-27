'use client'

import { useRouter } from 'next/navigation'
import { PageHeader } from '@/components/ui/PageHeader'
import { toast } from 'sonner'
import { confirmAction, showError } from '@/components/ui/ConfirmDialog'
import { isProtectedAccount } from '@/lib/auth/account-policy'
import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useModalBodyLock } from '@/lib/hooks/useModalBodyLock'
import { usePermissions } from '@/lib/context/UserRoleContext'
import type { ProfileWithStats } from '@/lib/data/profiles'
import type { UserRole } from '@/types/database'
import {
saveUserAction,
toggleUserActiveAction,
deleteUserAction,
permanentDeleteUserAction,
resetUserPasswordAction,
getUserAuditLogsAction,
type UserAuditRecord,
} from '@/app/(app)/settings/users/actions'
import ResetPasswordModal from './users/ResetPasswordModal'
import UserFormModal from './users/UserFormModal'
import UserViewModal from './users/UserViewModal'
import UsersTable from './users/UsersTable'

interface Props {
  initialProfiles: ProfileWithStats[]
  currentUserRole?: UserRole
}

export default function UsersClient({ initialProfiles }: Props) {
  const router = useRouter()
  const { isSuperAdmin, can, profile: currentProfile } = usePermissions()
  const canManageUsers = can('users', 'create_users') || isSuperAdmin
  const canEditUsers = can('users', 'edit_users')
  const canDeleteUsers = can('users', 'delete_users')
  const protectedUser = (u: ProfileWithStats) => isProtectedAccount(u) || u.id === currentProfile?.id
  const canManagePermissions = can('users', 'manage_permissions') || isSuperAdmin
  const [profiles, setProfiles] = useState<ProfileWithStats[]>(initialProfiles)
  const [auditLogs, setAuditLogs] = useState<UserAuditRecord[]>([])

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [deptFilter, setDeptFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Modals & Floating Menu State
  const [activeMenuUser, setActiveMenuUser] = useState<ProfileWithStats | null>(null)
  const [menuCoords, setMenuCoords] = useState<{ top?: number; bottom?: number; right: number } | null>(null)
  const [viewingUser, setViewingUser] = useState<ProfileWithStats | null>(null)
  const [editingUser, setEditingUser] = useState<ProfileWithStats | null>(null)
  const [resetPassUser, setResetPassUser] = useState<ProfileWithStats | null>(null)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useModalBodyLock(Boolean(viewingUser || editingUser || resetPassUser || isAddModalOpen))

  useEffect(() => {
    function handleScrollOrResize() {
      if (activeMenuUser) {
        setActiveMenuUser(null)
        setMenuCoords(null)
      }
    }
    if (activeMenuUser) {
      window.addEventListener('scroll', handleScrollOrResize, true)
      window.addEventListener('resize', handleScrollOrResize)
    }
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [activeMenuUser])

  // Form Fields
  const [formId, setFormId] = useState<string>('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<UserRole>('lawyer')
  const [dept, setDept] = useState('')
  const [title, setTitle] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [active, setActive] = useState(true)
  const [initialPassword, setInitialPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const hasOpenModal = !!(viewingUser || isAddModalOpen || resetPassUser)

  useModalBodyLock(hasOpenModal, () => {
    setViewingUser(null)
    setIsAddModalOpen(false)
    setResetPassUser(null)
    setActiveMenuUser(null)
  })

  useEffect(() => {
    async function loadAudit() {
      const res = await getUserAuditLogsAction()
      if (res.success) {
        setAuditLogs(res.data)
      }
    }
    loadAudit()
  }, [])

  // Auto-close action menu on scroll or resize to prevent jumping
  useEffect(() => {
    if (!activeMenuUser) return
    const handleScrollOrResize = () => {
      setActiveMenuUser(null)
      setMenuCoords(null)
    }
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [activeMenuUser])

  // Unique departments list
  const departments = useMemo(() => {
    const set = new Set<string>()
    profiles.forEach(p => {
      if (p.dept) set.add(p.dept)
    })
    return Array.from(set)
  }, [profiles])

  // Filtered users list
  const filteredProfiles = useMemo(() => {
    return profiles.filter(p => {
      const q = searchQuery.trim().toLowerCase()
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        (p.phone && p.phone.includes(q)) ||
        (p.dept && p.dept.toLowerCase().includes(q))

      const matchesRole = roleFilter === 'all' || p.role === roleFilter
      const matchesDept = deptFilter === 'all' || p.dept === deptFilter
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && p.active) ||
        (statusFilter === 'inactive' && !p.active)

      return matchesSearch && matchesRole && matchesDept && matchesStatus
    })
  }, [profiles, searchQuery, roleFilter, deptFilter, statusFilter])

  const openAddModal = () => {
    setEditingUser(null)
    setFormId('')
    setName('')
    setRole('lawyer')
    setDept('')
    setTitle('')
    setPhone('')
    setEmail('')
    setInitialPassword('')
    setActive(true)
    setIsAddModalOpen(true)
  }

  const openEditModal = (user: ProfileWithStats) => {
    if (protectedUser(user) || !canEditUsers) {
      void showError('عذراً، يقتصر تعديل حسابات Super Admin على المدير الأعلى فقط', 'إدارة المستخدمين')
      return
    }
    setEditingUser(user)
    setFormId(user.id)
    setName(user.name)
    setRole(user.role)
    setDept(user.dept || '')
    setTitle(user.title || '')
    setPhone(user.phone || '')
    setEmail(user.email || `${user.name.toLowerCase()}@khazraji-law.com`)
    setActive(user.active)
    setIsAddModalOpen(true)
  }

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    setMessage(null)

    const res = await saveUserAction({
      id: formId || undefined,
      name,
      role,
      dept,
      title,
      phone,
      email,
      active,
      ...(!formId ? { password: initialPassword } : {}),
    })
    setLoading(false)

    if (res.success) {
      toast.success('تم حفظ بيانات المستخدم')
      if (editingUser) {
        setProfiles(prev => prev.map(p => (p.id === res.data!.id ? res.data! : p)))
        setMessage({ type: 'ok', text: 'تم تحديث بيانات ورتبة المستخدم بنجاح' })
      } else {
        setProfiles(prev => [...prev, res.data!])
        setMessage({ type: 'ok', text: 'تم إنشاء حساب الدخول بنجاح' })
      }
      setIsAddModalOpen(false)
      setInitialPassword('')
      router.refresh()
      const auditRes = await getUserAuditLogsAction()
      if (auditRes.success && auditRes.data) setAuditLogs(auditRes.data)
    } else {
      setMessage({ type: 'err', text: res.error || 'حدث خطأ أثناء الحفظ' })
    }
  }

  const handleToggleActive = async (user: ProfileWithStats) => {
    if (protectedUser(user) || !canEditUsers) {
      void showError('لا يمكن تعطيل حساب Super Admin', 'إدارة المستخدمين')
      return
    }
    const res = await toggleUserActiveAction(user.id)
    if (!res.success) setMessage({ type: 'err', text: res.error })
    if (res.success) {
      toast.success('تم تحديث حالة الحساب')
      setProfiles(prev => prev.map(p => (p.id === user.id ? { ...p, active: res.active! } : p)))
      const auditRes = await getUserAuditLogsAction()
      if (auditRes.success && auditRes.data) setAuditLogs(auditRes.data)
    }
  }

  const handleSoftDeleteUser = async (user: ProfileWithStats) => {
    if (!canDeleteUsers) {
      void showError('عذراً، يقتصر تعطيل وأرشفة الحسابات على Super Admin فقط', 'إدارة المستخدمين')
      return
    }
    if (protectedUser(user)) {
      void showError('لا يمكن حذف أو أرشفة حساب Super Admin الرئيسي', 'إدارة المستخدمين')
      return
    }
    if (!(await confirmAction({ title: `تعطيل وأرشفة حساب «${user.name}»`, message: 'ستُحفظ جميع المعاملات وسجل التدقيق، ولن تُمسح أي بيانات.', tone: 'warn', confirmText: 'تعطيل وأرشفة' }))) {
      return
    }
    const res = await deleteUserAction(user.id)
    if (!res.success) setMessage({ type: 'err', text: res.error })
    if (res.success) {
      toast.success('تمت أرشفة الحساب')
      setProfiles(prev => prev.map(p => (p.id === user.id ? { ...p, active: false } : p)))
      setMessage({ type: 'ok', text: `تم تعطيل وأرشفة حساب ${user.name} مع حفظ كافة السجلات` })
      const auditRes = await getUserAuditLogsAction()
      if (auditRes.success && auditRes.data) setAuditLogs(auditRes.data)
    }
  }

  const handlePermanentDeleteUser = async (user: ProfileWithStats) => {
    if (!canDeleteUsers) {
      void showError('عذراً، يقتصر حذف الحسابات نهائياً على Super Admin فقط', 'إدارة المستخدمين')
      return
    }
    if (protectedUser(user)) {
      void showError('لا يمكن حذف حساب Super Admin الرئيسي نهائياً', 'إدارة المستخدمين')
      return
    }
    if (!(await confirmAction({ title: `حذف المستخدم «${user.name}» نهائياً`, message: 'سيُحذف من النظام ومن حسابات تسجيل الدخول. لا يمكن التراجع عن هذا الإجراء.', tone: 'danger', confirmText: 'حذف نهائي' }))) {
      return
    }

    setLoading(true)
    const res = await permanentDeleteUserAction(user.id)
    setLoading(false)

    if (res.success) {
      toast.success('تم حذف المستخدم نهائياً')
      setProfiles(prev => prev.filter(p => p.id !== user.id))
      setMessage({ type: 'ok', text: `تم حذف المستخدم ${user.name} نهائياً من النظام وقاعدة البيانات` })
      const auditRes = await getUserAuditLogsAction()
      if (auditRes.success && auditRes.data) setAuditLogs(auditRes.data)
    } else {
      setMessage({ type: 'err', text: res.error || 'فشل حذف المستخدم' })
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetPassUser) return
    setLoading(true)
    const res = await resetUserPasswordAction(resetPassUser.id, newPassword)
    setLoading(false)
    if (res.success) {
      toast.success('تم تغيير كلمة المرور')
      setMessage({ type: 'ok', text: res.message || 'تم تحديث كلمة المرور' })
      setResetPassUser(null)
      setNewPassword('')
      const auditRes = await getUserAuditLogsAction()
      if (auditRes.success && auditRes.data) setAuditLogs(auditRes.data)
    } else {
      setMessage({ type: 'err', text: res.error || 'فشلت العملية' })
    }
  }

  return (
    <div className="flex flex-col w-full gap-6 relative z-10">
      
      <PageHeader
        icon="group"
        tone="accent"
        title="المستخدمون والصلاحيات"
        subtitle="مكتب المحامي عبدالحسن الخزرجي — التحكم بالأدوار الخماسية وتفعيل البروفايلات"
        actions={
          <>
<div className="flex items-center gap-3">
          {canManagePermissions && (
            <Link
              href="/settings/permissions"
              className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border border-[var(--glass-border)] bg-[var(--surface-2)] text-[var(--text)] hover:bg-[var(--surface-3)] transition shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">key</span>
              <span>مصفوفة الصلاحيات</span>
            </Link>
          )}

          {canManageUsers && (
            <button
              type="button"
              onClick={openAddModal}
              className="flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold bg-[var(--accent)] text-white dark:text-slate-950 shadow-lg hover:opacity-95 transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              <span>إضافة مستخدم جديد</span>
            </button>
          )}
        </div>
          </>
        }
      />

      {/* Alert Banner */}
      {message && (
        <div
          className={`p-4 rounded-2xl text-sm font-bold flex items-center justify-between backdrop-blur-md shadow-md border ${
            message.type === 'ok'
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
              : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
          }`}
        >
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} className="opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}

      {/* 2. Compact Search & Filter Toolbar */}
      <div className="glass-card rounded-[24px] p-5 flex flex-col lg:flex-row items-center justify-between gap-4 w-full">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-3)] text-[20px] pointer-events-none">
            search
          </span>
          <input
            type="text"
            style={{ paddingRight: '46px', paddingLeft: '14px' }}
            className="w-full search-input pr-12 pl-4 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--glass-border)] text-[var(--text)] placeholder:text-[var(--text-3)] text-sm font-medium focus:outline-none focus:border-[var(--accent)] transition-all"
            placeholder="بحث باسم المستخدم، البريد الإلكتروني، الهاتف، القسم..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex items-center gap-2.5 flex-wrap [&>select]:w-auto [&>select]:flex-1 [&>select]:min-w-[130px]">
          {/* Role Filter */}
          <select
            className="px-4 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--glass-border)] text-[var(--text)] text-xs font-semibold focus:outline-none transition cursor-pointer"
            aria-label="تصفية حسب الدور"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="all">كل الأدوار</option>
            <option value="super_admin">مدير النظام الأعلى</option>
            <option value="admin">مدير النظام</option>
            <option value="manager">مدير العمليات</option>
            <option value="lawyer">محامي</option>
            <option value="staff">موظف</option>
          </select>

          {/* Department Filter */}
          <select
            className="px-4 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--glass-border)] text-[var(--text)] text-xs font-semibold focus:outline-none transition cursor-pointer"
            aria-label="تصفية حسب القسم"
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value)}
          >
            <option value="all">كل الأقسام</option>
            {departments.map(d => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            className="px-4 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--glass-border)] text-[var(--text)] text-xs font-semibold focus:outline-none transition cursor-pointer"
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">كل الحالات</option>
            <option value="active">نشط</option>
            <option value="inactive">معطّل</option>
          </select>

          {/* Counter Badge */}
          <div className="px-3.5 py-2 rounded-xl bg-[var(--accent-soft)] border border-[color:color-mix(in_srgb,var(--accent)_20%,transparent)] text-[var(--accent)] text-xs font-bold whitespace-nowrap">
            {filteredProfiles.length} مستخدم
          </div>
        </div>
      </div>

      {/* 3. Modern Glassmorphism Users Table */}
      <div className="glass-card rounded-[28px] shadow-xl w-full border border-[var(--glass-border)]">
        <div className="overflow-x-auto">
          <UsersTable
            filteredProfiles={filteredProfiles}
            activeMenuUser={activeMenuUser}
            setActiveMenuUser={setActiveMenuUser}
            setMenuCoords={setMenuCoords}
          />
        </div>
      </div>

      {/* Floating Actions Menu Portal */}
      {activeMenuUser && menuCoords && typeof document !== 'undefined' && createPortal(
        <>
          <div
            className="fixed inset-0 z-[999998] bg-black/10 sm:bg-transparent"
            onClick={() => {
              setActiveMenuUser(null)
              setMenuCoords(null)
            }}
          />
          <div
            className="fixed z-[999999] min-w-[200px] max-w-[90vw] bg-[var(--surface)] border border-[var(--glass-border)] rounded-2xl shadow-2xl p-1.5 text-right flex flex-col gap-1 backdrop-blur-2xl animate-scale-in"
            style={{
              top: `${menuCoords.top}px`,
              right: `${menuCoords.right}px`,
            }}
            onClick={e => e.stopPropagation()}
            dir="rtl"
          >
            {/* View */}
            <button
              type="button"
              onClick={() => {
                const cur = activeMenuUser
                setActiveMenuUser(null)
                setMenuCoords(null)
                setViewingUser(cur)
              }}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-[var(--accent)]">visibility</span>
              <span>عرض البيانات الكاملة</span>
            </button>

            {/* Edit */}
            <button
              disabled={!canEditUsers || protectedUser(activeMenuUser)}
              type="button"
              onClick={() => {
                const cur = activeMenuUser
                setActiveMenuUser(null)
                setMenuCoords(null)
                openEditModal(cur)
              }}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-400">edit</span>
              <span>تعديل البروفايل والدور</span>
            </button>

            {/* Activate / Deactivate */}
            <button
              disabled={!canEditUsers || protectedUser(activeMenuUser)}
              type="button"
              onClick={() => {
                const cur = activeMenuUser
                setActiveMenuUser(null)
                setMenuCoords(null)
                handleToggleActive(cur)
              }}
              className={`flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right ${
                activeMenuUser.active ? 'text-amber-500' : 'text-emerald-500'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                {activeMenuUser.active ? 'block' : 'check_circle'}
              </span>
              <span>{activeMenuUser.active ? 'تعطيل الحساب' : 'تفعيل الحساب'}</span>
            </button>

            {/* Reset Password */}
            <button
              disabled={!canEditUsers || protectedUser(activeMenuUser)}
              type="button"
              onClick={() => {
                const cur = activeMenuUser
                setActiveMenuUser(null)
                setMenuCoords(null)
                setResetPassUser(cur)
              }}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-2)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-right"
            >
              <span className="material-symbols-outlined text-[16px] text-purple-400">lock_reset</span>
              <span>إعادة ضبط كلمة المرور</span>
            </button>

            {/* Soft Delete / Archive */}
            {canDeleteUsers && !protectedUser(activeMenuUser) && (
              <button
                type="button"
                onClick={() => {
                  const cur = activeMenuUser
                  setActiveMenuUser(null)
                  setMenuCoords(null)
                  handleSoftDeleteUser(cur)
                }}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-amber-500 hover:bg-amber-500/10 transition-colors cursor-pointer text-right"
              >
                <span className="material-symbols-outlined text-[16px]">archive</span>
                <span>أرشفة وتعطيل الحساب</span>
              </button>
            )}

            {/* Permanent Delete */}
            {canDeleteUsers && !protectedUser(activeMenuUser) && (
              <button
                type="button"
                onClick={() => {
                  const cur = activeMenuUser
                  setActiveMenuUser(null)
                  setMenuCoords(null)
                  handlePermanentDeleteUser(cur)
                }}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer text-right"
              >
                <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                <span>حذف المستخدم نهائياً</span>
              </button>
            )}
          </div>
        </>,
        document.body
      )}

      {/* MODAL 1: View User Details */}
      {viewingUser && (
        <UserViewModal setViewingUser={setViewingUser} viewingUser={viewingUser} auditLogs={auditLogs} />
      )}

      {/* MODAL 2: Add / Edit User Profile Modal */}
      {isAddModalOpen && (
        <UserFormModal
          setIsAddModalOpen={setIsAddModalOpen}
          editingUser={editingUser}
          handleSaveUser={handleSaveUser}
          email={email}
          setEmail={setEmail}
          initialPassword={initialPassword}
          setInitialPassword={setInitialPassword}
          name={name}
          setName={setName}
          role={role}
          setRole={setRole}
          protectedUser={protectedUser}
          isSuperAdmin={isSuperAdmin}
          dept={dept}
          setDept={setDept}
          phone={phone}
          setPhone={setPhone}
          active={active}
          setActive={setActive}
          loading={loading}
        />
      )}

      {/* MODAL 3: Reset Password Modal */}
      {resetPassUser && (
        <ResetPasswordModal
          setResetPassUser={setResetPassUser}
          resetPassUser={resetPassUser}
          handleResetPassword={handleResetPassword}
          newPassword={newPassword}
          setNewPassword={setNewPassword}
          loading={loading}
        />
      )}
    </div>
  )
}
