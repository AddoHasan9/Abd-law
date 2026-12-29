-- 1) تثبيت search_path لكل دوال التطبيق (تحذير function_search_path_mutable)
alter function public.company_submitted(uuid)            set search_path = public, pg_temp;
alter function public.company_submitted_at(uuid)         set search_path = public, pg_temp;
alter function public.company_penalty(uuid)              set search_path = public, pg_temp;
alter function public.company_grace_days(uuid)           set search_path = public, pg_temp;
alter function public.shareholder_count(uuid)            set search_path = public, pg_temp;
alter function public.first_obligation_year(date)        set search_path = public, pg_temp;
alter function public.financial_statement_penalty(uuid)  set search_path = public, pg_temp;
alter function public.ensure_current_fs_obligations()    set search_path = public, pg_temp;
alter function public.next_task_no()                     set search_path = public, pg_temp;
alter function public.set_task_no()                      set search_path = public, pg_temp;
alter function public.after_company_insert()             set search_path = public, pg_temp;
alter function public.after_deposit_insert()             set search_path = public, pg_temp;
alter function public.search_all(text)                   set search_path = public, pg_temp;
alter function public.my_role()                          set search_path = public, pg_temp;
alter function public.is_staff()                         set search_path = public, pg_temp;
alter function public.is_admin_or_super()                set search_path = public, pg_temp;

-- 2) منع استدعاء الدوال الداخلية عبر REST RPC للزوّار (anon)
--    ملاحظة: authenticated يبقى يملك EXECUTE لأن سياسات RLS تستدعي
--    is_staff()/my_role()/is_admin_or_super() أثناء تقييم كل استعلام.
revoke execute on function public.is_staff()          from anon;
revoke execute on function public.my_role()           from anon;
revoke execute on function public.is_admin_or_super() from anon;

-- 3) handle_new_user دالة محفّز فقط (on_auth_user_created) — لا يجوز
--    استدعاؤها كـ RPC من أي دور. المحفّزات لا تحتاج EXECUTE للمستدعي.
revoke execute on function public.handle_new_user() from anon, authenticated, public;
