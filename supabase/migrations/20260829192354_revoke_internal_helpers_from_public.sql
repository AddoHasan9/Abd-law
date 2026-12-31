-- سحب EXECUTE من PUBLIC (سبب بقاء anon قادرًا على الاستدعاء عبر RPC).
-- authenticated و service_role يحتفظان بمنحهما الصريح — RLS يحتاجهما.
revoke execute on function public.is_staff()          from public;
revoke execute on function public.my_role()           from public;
revoke execute on function public.is_admin_or_super() from public;

grant  execute on function public.is_staff()          to authenticated, service_role;
grant  execute on function public.my_role()           to authenticated, service_role;
grant  execute on function public.is_admin_or_super() to authenticated, service_role;
