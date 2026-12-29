-- 1. أعمدة ناقصة على جدول الشركات
alter table companies
  add column if not exists financial_statements_enabled boolean not null default false,
  add column if not exists establishment_date date,
  add column if not exists last_completed_fs_year integer,
  add column if not exists fs_first_method text
    check (fs_first_method in ('standard', 'merge_next_year') or fs_first_method is null),
  add column if not exists accounting_notes jsonb;

-- 2. جدول هويات الشركات
create table if not exists company_ids (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  id_type text not null check (id_type in ('importer_id', 'tax_id', 'planning_id', 'chamber_id')),
  id_number text,
  manager_name text,
  issue_date date,
  expiry_date date,
  tx_start_date date,
  grade text,
  created_at timestamptz not null default now()
);
create index if not exists company_ids_company_id_idx on company_ids (company_id);
create index if not exists company_ids_id_type_idx on company_ids (id_type);

-- 3. المدير المفوض
create table if not exists company_managers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  phone text,
  id_number text,
  start_date date,
  end_date date,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists company_managers_company_id_idx on company_managers (company_id);

-- 4. المساهمون
create table if not exists company_shareholders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  share_percentage numeric,
  share_amount numeric,
  nationality text,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists company_shareholders_company_id_idx on company_shareholders (company_id);

-- 5. العلامات التجارية
create table if not exists trademarks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  registration_no text,
  status text not null default 'pending' check (status in ('pending', 'registered', 'rejected', 'expired')),
  registered_date date,
  expiry_date date,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists trademarks_company_id_idx on trademarks (company_id);

-- 6. ربط سجل التواصل بالشركة مباشرة
alter table comms
  add column if not exists company_id uuid references companies(id) on delete cascade;
create index if not exists comms_company_id_idx on comms (company_id);

-- 7. السجل الزمني الدائم للشركة
create table if not exists company_timeline (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  event_type text not null,
  title text not null,
  description text,
  actor_id uuid references profiles(id) on delete set null,
  actor_name text,
  related_link text,
  created_at timestamptz not null default now()
);
create index if not exists company_timeline_company_id_idx on company_timeline (company_id);
create index if not exists company_timeline_created_at_idx on company_timeline (created_at desc);

-- 8. جدول الحسابات الختامية والإشعارات والتذكيرات
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  title text not null,
  description text,
  type text not null default 'general',
  related_company_id uuid references companies(id) on delete set null,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists financial_statements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  year integer not null,
  date_received date,
  date_submitted date,
  notes text,
  created_at timestamptz not null default now(),
  constraint unique_company_fs_year unique (company_id, year)
);

-- منح الصلاحيات
grant all on company_ids, company_managers, company_shareholders, trademarks, company_timeline, notifications, financial_statements
  to anon, authenticated, service_role;
