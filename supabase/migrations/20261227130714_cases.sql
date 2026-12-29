-- قسم الدعاوي: ملف الدعوى + دفتر الجلسات. إضافة فقط، لا تغيّر جداول قائمة عدا عمودين اختياريين في reminders.
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 300),   -- موضوع الدعوى
  case_no text,                                   -- رقم الدعوى كما في المحكمة (مثلاً 1250/ب/2026)
  court text,
  case_type text not null default 'civil' check (case_type in ('civil','personal','commercial','labor','criminal','admin','execution','other')),
  stage text not null default 'first' check (stage in ('first','appeal','cassation','correction','execution')),
  status text not null default 'active' check (status in ('active','suspended','decided','closed')),
  client_name text not null check (char_length(client_name) between 1 and 200),
  client_role text not null default 'plaintiff' check (client_role in ('plaintiff','defendant','third','complainant','accused')),
  opponent_name text,
  opponent_lawyer text,
  company_id uuid references public.companies(id) on delete set null,
  assignee_id uuid references public.profiles(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  filed_date date,
  claim_amount numeric check (claim_amount is null or claim_amount >= 0),
  notes text,
  decision_text text,
  decision_date date,
  notified_date date,                             -- تاريخ التبليغ بالحكم
  appeal_deadline date,                           -- آخر يوم للطعن (يؤكده المحامي)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cases_status_idx on public.cases(status);
create index if not exists cases_company_idx on public.cases(company_id);
create index if not exists cases_assignee_idx on public.cases(assignee_id);
create index if not exists cases_owner_idx on public.cases(owner_id);

create table if not exists public.case_sessions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  session_date date not null,
  session_time time,
  purpose text,                                   -- المطلوب في الجلسة
  result text,                                    -- ما جرى فيها / سبب التأجيل
  remind_before integer check (remind_before is null or remind_before between 0 and 10080),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists case_sessions_case_idx on public.case_sessions(case_id, session_date);
create index if not exists case_sessions_creator_idx on public.case_sessions(created_by);

-- القراءة عبر الخادم فقط (service role بعد فحص الصلاحية)؛ RLS مفعّل بسياسة قراءة لفريق العمل
alter table public.cases enable row level security;
alter table public.case_sessions enable row level security;
drop policy if exists cases_staff_select on public.cases;
create policy cases_staff_select on public.cases for select to authenticated using ((select public.is_staff()));
drop policy if exists case_sessions_staff_select on public.case_sessions;
create policy case_sessions_staff_select on public.case_sessions for select to authenticated using ((select public.is_staff()));

-- تذكير الجلسة القادمة ومدة الطعن عبر نظام التذكيرات الحالي (إشعار الهاتف)
alter table public.reminders add column if not exists case_id uuid references public.cases(id) on delete cascade;
alter table public.reminders add column if not exists case_kind text check (case_kind is null or case_kind in ('session','appeal'));
create unique index if not exists reminders_case_uidx on public.reminders(case_id, case_kind) where case_id is not null;
