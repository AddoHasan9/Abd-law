-- المشغّل القديم كان يضيف 8 خطوات عامة قديمة فوق خطوات التأسيس الـ 8 التي يضيفها التطبيق
-- فتتكرر كل خطوة مرتين ويضيع التقدم عند إعادة التحميل
create or replace function public.after_company_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- خطوات سير العمل يولّدها التطبيق (قالب التأسيس الرسمي)؛ لا شيء هنا
  return new;
end $$;

delete from public.workflow_steps
where step_key in ('study','feasible','offer','issue','notify','approve','assign','finish');

-- ضمان عدم تكرار الخطوة لنفس الشركة مستقبلاً
create unique index if not exists workflow_steps_company_order_uniq on public.workflow_steps (company_id, step_order);
