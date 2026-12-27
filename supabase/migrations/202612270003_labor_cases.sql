-- الدعاوي العمالية: بيانات الموظف، نوع الشكوى، وين وصلت، والمبالغ المدفوعة له. إضافة فقط.
alter table public.cases
  add column if not exists client_kind text not null default 'company' check (client_kind in ('company','person')),
  add column if not exists complaints text[] not null default '{}',
  add column if not exists current_state text,
  add column if not exists opponent_phone text,
  add column if not exists employee_status text check (employee_status is null or employee_status in ('former','current')),
  add column if not exists job_title text,
  add column if not exists work_start date,
  add column if not exists work_end date,
  add column if not exists last_salary numeric check (last_salary is null or last_salary >= 0);

create table if not exists public.case_payments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  amount numeric not null check (amount > 0),
  paid_on date not null,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists case_payments_case_idx on public.case_payments(case_id, paid_on);
create index if not exists case_payments_creator_idx on public.case_payments(created_by);
alter table public.case_payments enable row level security;
drop policy if exists case_payments_staff_select on public.case_payments;
create policy case_payments_staff_select on public.case_payments for select to authenticated using ((select public.is_staff()));
