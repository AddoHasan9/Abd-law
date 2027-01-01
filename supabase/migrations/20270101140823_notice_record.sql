-- المعاملة التي يخصها التنبيه: نوعها ومعرّفها وتفاصيلها وقت الإرسال. إضافة فقط.
alter table public.notifications add column if not exists record jsonb;
