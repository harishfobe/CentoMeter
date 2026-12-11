-- Extra fields the app's request forms collect, and phone from sign-up details.

alter table public.location_requests
  add column message text check (char_length(message) <= 500),
  add column budget text check (char_length(budget) <= 60),
  add column timeline text check (char_length(timeline) <= 60);

alter table public.visit_requests
  add column buyer_email text check (buyer_email is null or buyer_email ~ '^\S+@\S+\.\S+$'),
  add column time_slot text check (char_length(time_slot) <= 40),
  add column contact_method text check (contact_method in ('WhatsApp', 'Phone', 'Email'));

drop function public.request_location(text, text, text, boolean, text);
create function public.request_location(p_listing text, p_name text, p_phone text,
                                        p_consent boolean, p_source text default 'direct',
                                        p_message text default null, p_budget text default null,
                                        p_timeline text default null)
returns public.location_requests
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  l public.listings;
  last_req public.location_requests;
  phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  result public.location_requests;
begin
  if uid is null then
    raise exception 'Sign in to request a location.' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2
     or phone !~ '^[6-9][0-9]{9}$' or not coalesce(p_consent, false) then
    raise exception 'Enter your name, a valid Indian mobile and consent.' using errcode = '22023';
  end if;
  select * into l from public.listings
  where id = p_listing and status in ('available', 'reserved') and agent_id is not null;
  if not found then
    raise exception 'This listing is not accepting location requests.' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text, 42));

  select * into last_req from public.location_requests
  where buyer_id = uid and listing_id = p_listing order by created_at desc limit 1;
  if found then
    if last_req.status = 'requested'
       or (last_req.status = 'approved' and (last_req.expires_at is null or last_req.expires_at > now())) then
      raise exception 'A request is already active.' using errcode = 'P0001';
    end if;
    if last_req.status in ('declined', 'revoked')
       and coalesce(last_req.replied_at, last_req.created_at) > now() - interval '24 hours' then
      raise exception 'Please wait 24 hours after a decline or revocation.' using errcode = 'P0001';
    end if;
  end if;
  if (select count(*) from public.location_requests
      where buyer_id = uid and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'Daily request limit reached. Try tomorrow.' using errcode = 'P0001';
  end if;

  insert into public.location_requests (listing_id, agent_id, buyer_id, buyer_name, buyer_phone, consent,
                                        source, message, budget, timeline)
  values (p_listing, l.agent_id, uid, trim(p_name), phone, true,
          case when p_source in ('ig', 'share') then p_source else 'direct' end,
          nullif(left(trim(p_message), 500), ''), nullif(left(trim(p_budget), 60), ''),
          nullif(left(trim(p_timeline), 60), ''))
  returning * into result;
  return result;
end $$;

drop function public.request_visit(text, text, text, date);
create function public.request_visit(p_listing text, p_name text, p_phone text, p_date date,
                                     p_email text default null, p_slot text default null,
                                     p_method text default null)
returns public.visit_requests
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  l public.listings;
  phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  email text := nullif(trim(p_email), '');
  result public.visit_requests;
begin
  if uid is null then
    raise exception 'Sign in to request a visit.' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2 or phone !~ '^[6-9][0-9]{9}$' or p_date is null then
    raise exception 'Enter your name, a valid Indian mobile and a visit date.' using errcode = '22023';
  end if;
  if email is not null and email !~ '^\S+@\S+\.\S+$' then
    raise exception 'Enter a valid email address or leave it blank.' using errcode = '22023';
  end if;
  if p_date < (now() at time zone 'Asia/Kolkata')::date
     or p_date > (now() at time zone 'Asia/Kolkata')::date + 90 then
    raise exception 'Choose a visit date within the next 90 days.' using errcode = '22023';
  end if;
  select * into l from public.listings where id = p_listing and status in ('available', 'reserved');
  if not found then
    raise exception 'This listing is not accepting visits.' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 43));
  if (select count(*) from public.visit_requests
      where buyer_id = uid and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'Daily visit request limit reached. Try tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.visit_requests (listing_id, agent_id, owner_id, buyer_id, buyer_name, buyer_phone,
                                     visit_date, buyer_email, time_slot, contact_method)
  values (p_listing, l.agent_id, l.owner_id, uid, trim(p_name), phone, p_date, email,
          nullif(left(trim(p_slot), 40), ''),
          case when p_method in ('WhatsApp', 'Phone', 'Email') then p_method end)
  returning * into result;
  return result;
end $$;

revoke execute on function public.request_location(text, text, text, boolean, text, text, text, text),
  public.request_visit(text, text, text, date, text, text, text) from public, anon;
grant execute on function public.request_location(text, text, text, boolean, text, text, text, text),
  public.request_visit(text, text, text, date, text, text, text) to authenticated;

-- Use the phone typed at sign-up when the auth record has none.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wants_agent boolean := meta ->> 'role' = 'agent';
  display_name text := left(coalesce(nullif(trim(meta ->> 'name'), ''),
                                     nullif(trim(meta ->> 'full_name'), ''),
                                     split_part(coalesce(new.email, ''), '@', 1),
                                     ''), 80);
  raw_phone text := right(regexp_replace(coalesce(nullif(new.phone, ''), meta ->> 'phone', ''), '\D', '', 'g'), 10);
  base_handle text;
  candidate text;
  n int := 0;
begin
  insert into public.profiles (id, name, email, phone, role)
  values (
    new.id,
    display_name,
    new.email,
    case when raw_phone ~ '^[6-9][0-9]{9}$' then raw_phone end,
    case when wants_agent then 'agent'::public.app_role else 'user'::public.app_role end
  );

  if wants_agent and not coalesce(new.is_anonymous, false) then
    base_handle := left(regexp_replace(lower(coalesce(nullif(display_name, ''), 'agent')),
                                       '[^a-z0-9]+', '.', 'g'), 24);
    base_handle := trim(both '.' from base_handle);
    if char_length(base_handle) < 3 then base_handle := 'agent'; end if;
    candidate := base_handle;
    while exists (select 1 from public.agents where handle = candidate::extensions.citext) loop
      n := n + 1;
      candidate := base_handle || n;
    end loop;
    insert into public.agents (user_id, handle, name, city, whatsapp)
    values (new.id, candidate,
            case when char_length(display_name) >= 2 then display_name else 'CentoMeter agent' end,
            coalesce(nullif(meta ->> 'city', ''), 'Coimbatore'),
            case when raw_phone ~ '^[6-9][0-9]{9}$' then raw_phone end);
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
