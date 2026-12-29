-- موافقة وزارة الداخلية / جهاز الأمن الوطني على بعض نشاطات الشركات.
-- إضافة فقط: صف واحد لكل شركة. غياب الصف = لم يُحدَّد بعد هل تحتاج موافقة.
create table if not exists public.company_clearances (
  company_id uuid primary key references public.companies(id) on delete cascade,
  required boolean not null,
  authority text check (authority is null or authority in ('interior','security','both')),
  receipt_date date,        -- وصل الأدلة الجنائية باسم الشخص والشركة
  letter_date date,         -- كتاب مسجل الشركات إلى الجهة (تبدأ منه مدة 30–40 يوماً)
  letter_no text check (letter_no is null or char_length(letter_no) <= 100),
  last_check date,          -- آخر مراجعة لمسجل الشركات بلا نتيجة
  approved_date date,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists company_clearances_creator_idx on public.company_clearances(created_by);
alter table public.company_clearances enable row level security;
drop policy if exists company_clearances_staff_select on public.company_clearances;
create policy company_clearances_staff_select on public.company_clearances for select to authenticated using ((select public.is_staff()));

alter table public.reminders add column if not exists clearance_id uuid references public.company_clearances(company_id) on delete cascade;
create unique index if not exists reminders_clearance_uidx on public.reminders(clearance_id) where clearance_id is not null;

-- مرفقا الوصل والكتاب ضمن جدول المرفقات الحالي
alter table public.record_attachments drop constraint if exists record_attachments_entity_type_check;
alter table public.record_attachments add constraint record_attachments_entity_type_check
  check (entity_type in ('company_id','tax_assessment','company_certificate','deposit_letter','company_contract','clearance_receipt','clearance_letter'));

-- ملفات الدعوى: أكثر من ملف للدعوى الواحدة، والملف نفسه يُجلب عند فتحه فقط
create table if not exists public.case_files (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 160),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  data_url text not null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists case_files_case_idx on public.case_files(case_id, created_at);
create index if not exists case_files_uploader_idx on public.case_files(uploaded_by);
alter table public.case_files enable row level security; -- بلا سياسات: القراءة عبر الخادم بعد فحص الصلاحية
