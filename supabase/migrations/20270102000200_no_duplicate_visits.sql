-- One open visit per buyer, place, day and time. The app checks this only on the phone it was
-- booked from. Callers already hold a per-person lock, so two quick taps cannot both pass.
create function public.reject_duplicate_visit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.visit_requests v
             where v.buyer_id = new.buyer_id
               and v.listing_id is not distinct from new.listing_id
               and v.project_id is not distinct from new.project_id
               and v.visit_date = new.visit_date
               and v.time_slot is not distinct from new.time_slot
               and v.status in ('requested', 'accepted')) then
    raise exception 'You already have a visit at this time. Pick another day or time.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.reject_duplicate_visit() from public, anon, authenticated;
create trigger visit_requests_no_duplicate before insert on public.visit_requests
for each row execute function public.reject_duplicate_visit();
