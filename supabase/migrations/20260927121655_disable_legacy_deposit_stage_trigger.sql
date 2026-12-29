-- المشغّل القديم يضيف 3 مراحل تلقائياً فيتعارض مع المراحل الأربع التي يضيفها التطبيق
-- (إرسال، مشاور، محاسب، باركود) فيفشل إدخال التطبيق ولا تُنشأ مرحلة الباركود
create or replace function public.after_deposit_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  return new; -- مراحل الوديعة يولّدها التطبيق
end $$;
