-- New helper functions get EXECUTE for everyone by default; limit them to signed-in users.
revoke execute on function public.owns_listing(text), public.require_real_user(text) from public, anon;
grant execute on function public.owns_listing(text), public.require_real_user(text) to authenticated;
