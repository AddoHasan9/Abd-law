-- إشعارات موجّهة بين الزملاء + مهام وتذكيرات خاصة. إضافة فقط: لا يتغير أي صف موجود.
alter table public.notifications
  add column if not exists sender_id uuid references public.profiles(id) on delete set null,
  add column if not exists urgent boolean not null default false,
  add column if not exists batch_id uuid,
  add column if not exists devices integer,
  add column if not exists acked_at timestamptz,
  add column if not exists done_at timestamptz;
create index if not exists notifications_sender_idx on public.notifications(sender_id, created_at desc) where sender_id is not null;
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

alter table public.tasks add column if not exists is_private boolean not null default false;
alter table public.reminders add column if not exists is_private boolean not null default false;

-- القيود تُضاف فوق السياسات الموجودة (restrictive): الخاص لصاحبه فقط، حتى عن المدير، وحتى بالقراءة المباشرة
create policy tasks_private_owner on public.tasks as restrictive for all to authenticated
  using (not is_private or owner_id = (select auth.uid())) with check (not is_private or owner_id = (select auth.uid()));
create policy reminders_private_owner on public.reminders as restrictive for all to authenticated
  using (not is_private or owner_id = (select auth.uid())) with check (not is_private or owner_id = (select auth.uid()));
-- الإشعار الموجّه يقرؤه المرسل والمستلم فقط، ولا أحد يرسل باسم غيره
create policy notifications_direct_parties on public.notifications as restrictive for select to authenticated
  using (sender_id is null or user_id = (select auth.uid()) or sender_id = (select auth.uid()));
create policy notifications_own_sender on public.notifications as restrictive for insert to authenticated
  with check (sender_id is null or sender_id = (select auth.uid()));
