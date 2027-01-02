-- A visit the buyer cancelled stays cancelled, even when the lister replies at the same moment
-- or from a list loaded earlier. The buyer can always book again.
create or replace function public.decide_visit(p_visit uuid, p_status public.visit_status)
returns public.visit_requests language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  result public.visit_requests;
begin
  update public.visit_requests v set status = p_status, decided_at = now()
  where v.id = p_visit
    and (
      (p_status in ('accepted', 'declined') and v.status <> 'cancelled'
        and (v.agent_id = public.my_agent_id() or v.owner_id = uid or public.is_admin()))
      or (p_status = 'cancelled' and v.buyer_id = uid)
    )
  returning * into result;
  if found then return result; end if;
  if exists (select 1 from public.visit_requests v
             where v.id = p_visit and v.status = 'cancelled'
               and (v.agent_id = public.my_agent_id() or v.owner_id = uid or public.is_admin())) then
    raise exception 'The buyer cancelled this visit.' using errcode = 'P0001';
  end if;
  raise exception 'Visit not found or not yours to change.' using errcode = '42501';
end $$;
