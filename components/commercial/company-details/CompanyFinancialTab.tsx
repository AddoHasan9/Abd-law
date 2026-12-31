'use client'

/** تبويب تكليف الحسابات الختامية */
import type { useRouter } from 'next/navigation'
import type { Dispatch, SetStateAction } from 'react'
import { toast } from 'sonner'
import { Mi } from '@/components/ui/Mi'
import { confirmAction } from '@/components/ui/ConfirmDialog'
import { Icon } from '@/components/ui/Icon'
import { updateCompanyFSSettingsAction } from '@/app/(app)/commercial/financial-statements/actions'
import type { CompanyWithWorkflow } from '@/types/database'

interface Props {
  company: CompanyWithWorkflow
  isCompanyEstablished: boolean
  loading: boolean
  setLoading: Dispatch<SetStateAction<boolean>>
  setMessage: Dispatch<SetStateAction<{ type: "ok" | "err"; text: string; } | null>>
  router: ReturnType<typeof useRouter>
}

export default function CompanyFinancialTab({ company, isCompanyEstablished, loading, setLoading, setMessage, router }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '12px 0' }}>
      <div
        style={{
          padding: '24px',
          background: 'var(--surface-2)',
          border: '1px solid var(--line-soft)',
          borderRadius: 'var(--r-sm)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '16px',
        }}
      >
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: 'var(--r-sm)',
            background: company.financial_statements_enabled ? 'var(--ok-soft)' : 'var(--line-soft)',
            color: company.financial_statements_enabled ? 'var(--ok)' : 'var(--text-3)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon name="doc" />
        </div>

        <div>
          <h4 style={{ fontSize: 'var(--fs-4)', fontWeight: 700, margin: '0 0 4px 0' }}>
            حالة تكليف الحسابات الختامية
          </h4>
          <div style={{ fontSize: 'var(--fs-2)', color: 'var(--text-2)' }}>
            الحالة الحالية:{' '}
            {company.financial_statements_enabled ? (
              <span className="tag tag-ok" style={{ fontWeight: 500 }}>✓ مكلّفة بالحسابات الختامية</span>
            ) : (
              <span className="tag tag-gray" style={{ fontWeight: 500 }}>● غير مكلّف</span>
            )}
          </div>
        </div>

        <p style={{ fontSize: 'var(--fs-1)', color: 'var(--text-3)', maxWidth: '420px', margin: 0, lineHeight: 1.6 }}>
          {company.financial_statements_enabled
            ? 'تم تكليف المكتب بمتابعة الحسابات الختامية والميزانيات السنوية لهذه الشركة. يمكنك إدارة السنوات والغرامات والتذكيرات من مساحة العمل المستقلة.'
            : !isCompanyEstablished
            ? 'هذه الشركة قيد التأسيس حالياً — التكليف بالحسابات الختامية ممنوع وغير متاح إلا بعد اكتمال التأسيس بالكامل وصدور الشهادة الرسمية.'
            : 'إذا قام صاحب الشركة بتكليف المكتب بمتابعة الحسابات الختامية والميزانيات السنوية، اضغط زر التكليف أدناه لفتح وحدة الحسابات الختامية الخاصة بها.'}
        </p>

        {!company.financial_statements_enabled ? (
          !isCompanyEstablished ? (
            <div style={{ padding: '12px 24px', background: 'color-mix(in srgb, var(--bad-fill) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--bad-fill) 25%, transparent)', borderRadius: 'var(--r-sm)', fontSize: 'var(--fs-2)', color: 'var(--bad)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span><Mi n="block" />الحسابات الختامية ممنوعة للشركات قيد التأسيس</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                if (await confirmAction({ title: 'تكليف المكتب بالحسابات الختامية', message: 'هل تم تكليف المكتب بمتابعة الحسابات الختامية لهذه الشركة؟', tone: 'primary', confirmText: 'نعم، تم التكليف' })) {
                  setLoading(true)
                  const res = await updateCompanyFSSettingsAction(company.id, { financial_statements_enabled: true })
                  setLoading(false)
                  if (res.success) {
                    toast.success('تم تحديث إعدادات الحسابات الختامية')
                    setMessage({ type: 'ok', text: 'تم تكليف المكتب بالحسابات الختامية بنجاح' })
                    router.refresh()
                  } else {
                    setMessage({ type: 'err', text: res.error || 'تعذّر تكليف المكتب بالحسابات الختامية' })
                  }
                }
              }}
              className="btn btn-go"
              style={{ padding: '12px 24px', fontSize: 'var(--fs-3)', fontWeight: 500 }}
            >
              ✓ تكليف المكتب بالحسابات الختامية
            </button>
          )
        ) : (
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
            <a
              href={`/commercial/financial-statements?companyId=${company.id}`}
              className="btn btn-primary"
              style={{ padding: '12px 24px', fontSize: 'var(--fs-3)', fontWeight: 500, textDecoration: 'none' }}
            >
              فتح مساحة عمل الحسابات الختامية ←
            </a>
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                if (await confirmAction({ title: 'إلغاء تكليف الحسابات الختامية', message: 'لن تظهر الشركة بعد الآن في المهل القانونية أو قسم الميزانيات.', tone: 'warn', confirmText: 'إلغاء التكليف', cancelText: 'تراجع' })) {
                  setLoading(true)
                  const res = await updateCompanyFSSettingsAction(company.id, { financial_statements_enabled: false })
                  setLoading(false)
                  if (res.success) {
                    toast.success('تم تحديث إعدادات الحسابات الختامية')
                    setMessage({ type: 'ok', text: 'تم إلغاء تكليف المكتب بالحسابات الختامية' })
                    router.refresh()
                  } else {
                    setMessage({ type: 'err', text: res.error || 'تعذّر إلغاء التكليف' })
                  }
                }
              }}
              className="btn btn-ghost"
              style={{ padding: '12px 16px', fontSize: 'var(--fs-2)', color: 'var(--bad)' }}
            >
              إلغاء التكليف
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
