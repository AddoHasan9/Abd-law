-- حالة القراءة لكل موظف على حدة: الإشعار العام صف واحد يراه الجميع، فكانت قراءة موظف واحد تُخفيه عن الكل.
-- إضافة فقط. يُطبَّق قبل نشر الكود. بعده لا يستخدم التطبيق العمود notifications.is_read.
create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);
create index if not exists notification_reads_user_idx on public.notification_reads(user_id);
alter table public.notification_reads enable row level security; -- بلا سياسات: القراءة والكتابة عبر الخادم بعد فحص الصلاحية
revoke all on public.notification_reads from anon, authenticated;
grant all on public.notification_reads to service_role;

-- ما كان مقروءاً يبقى مقروءاً: الخاص لصاحبه، والعام لكل الموظفين
insert into public.notification_reads (notification_id, user_id)
select n.id, p.id
from public.notifications n
join public.profiles p on n.user_id is null or n.user_id = p.id
where n.is_read
on conflict do nothing;
