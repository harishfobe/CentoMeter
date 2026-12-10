-- Buyer data, location/visit requests, contact reveals, reports and agent analytics.

-- Saved listings, collections, notes, saved searches, recently viewed, follows -------------
create table public.saved_listings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id text not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index saved_listings_listing_idx on public.saved_listings (listing_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
create table public.collection_items (
  collection_id uuid not null references public.collections (id) on delete cascade,
  listing_id text not null references public.listings (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, listing_id)
);
create index collection_items_user_idx on public.collection_items (user_id);
create index collection_items_listing_idx on public.collection_items (listing_id);

create table public.listing_notes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id text not null references public.listings (id) on delete cascade,
  note text not null check (char_length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index listing_notes_listing_idx on public.listing_notes (listing_id);
create trigger listing_notes_touch before update on public.listing_notes
for each row execute function public.touch_updated_at();

create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  params jsonb not null default '{}'::jsonb
    check (jsonb_typeof(params) = 'object' and pg_column_size(params) < 8000),
  alerts boolean not null default true,
  created_at timestamptz not null default now()
);
create index saved_searches_user_idx on public.saved_searches (user_id);

create table public.recent_views (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id text not null references public.listings (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index recent_views_listing_idx on public.recent_views (listing_id);

create table public.agent_follows (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  agent_id text not null references public.agents (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, agent_id)
);
create index agent_follows_agent_idx on public.agent_follows (agent_id);

do $$
declare t text;
begin
  foreach t in array array['saved_listings', 'collections', 'collection_items', 'listing_notes',
                           'saved_searches', 'recent_views', 'agent_follows'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "Own rows" on public.%I for all to authenticated
                     using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- A collection item must belong to the caller's own collection.
create policy "Collection items: own collection" on public.collection_items
as restrictive for insert to authenticated
with check (exists (select 1 from public.collections c
                    where c.id = collection_id and c.user_id = (select auth.uid())));

-- Follower counts are public; who follows is not.
create function public.agent_follower_count(p_agent text)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.agent_follows where agent_id = p_agent;
$$;

-- Location requests ---------------------------------------------------------------------
create type public.access_status as enum ('requested', 'approved', 'declined', 'revoked');

create table public.location_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings (id) on delete cascade,
  agent_id text not null references public.agents (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  buyer_name text not null check (char_length(buyer_name) between 2 and 80),
  buyer_phone text not null check (buyer_phone ~ '^[6-9][0-9]{9}$'),
  consent boolean not null check (consent),
  source text not null default 'direct' check (source in ('direct', 'ig', 'share')),
  status public.access_status not null default 'requested',
  created_at timestamptz not null default now(),
  replied_at timestamptz,
  expires_at timestamptz
);
create index location_requests_buyer_idx on public.location_requests (buyer_id, created_at desc);
create index location_requests_agent_idx on public.location_requests (agent_id, created_at desc);
create index location_requests_listing_idx on public.location_requests (listing_id, buyer_id);

alter table public.location_requests enable row level security;
create policy "Location requests: buyer or agent reads" on public.location_requests
for select to authenticated
using (buyer_id = (select auth.uid()) or agent_id = (select public.my_agent_id()) or (select public.is_admin()));
revoke insert, update, delete on public.location_requests from anon, authenticated;

create function public.request_location(p_listing text, p_name text, p_phone text,
                                        p_consent boolean, p_source text default 'direct')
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
  if coalesce(trim(p_name), '') = '' or char_length(trim(p_name)) < 2
     or phone !~ '^[6-9][0-9]{9}$' or not coalesce(p_consent, false) then
    raise exception 'Enter your name, a valid Indian mobile and consent.' using errcode = '22023';
  end if;
  select * into l from public.listings
  where id = p_listing and status in ('available', 'reserved') and agent_id is not null;
  if not found then
    raise exception 'This listing is not accepting location requests.' using errcode = 'P0002';
  end if;

  -- Serialize per buyer so concurrent calls cannot bypass the limits.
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

  insert into public.location_requests (listing_id, agent_id, buyer_id, buyer_name, buyer_phone, consent, source)
  values (p_listing, l.agent_id, uid, trim(p_name), phone, true,
          case when p_source in ('ig', 'share') then p_source else 'direct' end)
  returning * into result;
  return result;
end $$;

create function public.decide_location_request(p_request uuid, p_status public.access_status,
                                               p_hours int default 24)
returns public.location_requests
language plpgsql security definer set search_path = '' as $$
declare
  result public.location_requests;
begin
  if p_status not in ('approved', 'declined', 'revoked') then
    raise exception 'Choose approve, decline or revoke.' using errcode = '22023';
  end if;
  if p_status = 'approved' and (p_hours is null or p_hours not between 1 and 720) then
    raise exception 'Approval must last between 1 hour and 30 days.' using errcode = '22023';
  end if;
  update public.location_requests set
    status = p_status,
    replied_at = now(),
    expires_at = case when p_status = 'approved' then now() + make_interval(hours => p_hours) end
  where id = p_request
    and (agent_id = public.my_agent_id() or public.is_admin())
    and (p_status <> 'revoked' or status = 'approved')
  returning * into result;
  if not found then
    raise exception 'Request not found or not yours to decide.' using errcode = '42501';
  end if;
  return result;
end $$;

-- Exact pin: owner, admin, public owner listings, or a buyer with a live approval.
create function public.get_listing_location(p_listing text)
returns table (lat double precision, lng double precision, boundary jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  l public.listings;
begin
  select * into l from public.listings where id = p_listing;
  if not found then return; end if;
  if l.owner_id = uid or public.is_admin()
     or (l.agent_id is null and l.status in ('available', 'reserved', 'sold', 'rented'))
     or exists (select 1 from public.location_requests r
                where r.listing_id = p_listing and r.buyer_id = uid and r.agent_id = l.agent_id
                  and r.status = 'approved' and r.expires_at > now()) then
    return query
      select coalesce(pv.exact_lat, l.lat), coalesce(pv.exact_lng, l.lng), pv.boundary
      from (select 1) one
      left join public.listing_private pv on pv.listing_id = p_listing;
  end if;
end $$;

-- Phone numbers: signed-in viewers only, at most 60 different listings a day.
create table public.contact_reveals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id text not null references public.listings (id) on delete cascade,
  revealed_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index contact_reveals_listing_idx on public.contact_reveals (listing_id);
alter table public.contact_reveals enable row level security;
revoke all on public.contact_reveals from anon, authenticated;

create function public.get_listing_contact(p_listing text)
returns table (contact_name text, phone text, whatsapp text)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  l public.listings;
begin
  if uid is null then
    raise exception 'Sign in to see contact details.' using errcode = '42501';
  end if;
  select * into l from public.listings
  where id = p_listing and (status in ('available', 'reserved') or owner_id = uid);
  if not found then return; end if;
  if l.owner_id is distinct from uid and not exists (
       select 1 from public.contact_reveals where user_id = uid and listing_id = p_listing) then
    if (select count(*) from public.contact_reveals
        where user_id = uid and revealed_at > now() - interval '24 hours') >= 60 then
      raise exception 'Daily contact limit reached. Try again tomorrow.' using errcode = 'P0001';
    end if;
    insert into public.contact_reveals (user_id, listing_id) values (uid, p_listing)
    on conflict do nothing;
  end if;
  if l.agent_id is not null then
    return query select a.name, a.whatsapp, a.whatsapp from public.agents a where a.id = l.agent_id;
  else
    return query select l.contact_name, pv.contact_phone, coalesce(pv.whatsapp, pv.contact_phone)
      from (select 1) one left join public.listing_private pv on pv.listing_id = p_listing;
  end if;
end $$;

-- Site visits -----------------------------------------------------------------------------
create type public.visit_status as enum ('requested', 'accepted', 'declined', 'cancelled');

create table public.visit_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings (id) on delete cascade,
  agent_id text references public.agents (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  buyer_name text not null check (char_length(buyer_name) between 2 and 80),
  buyer_phone text not null check (buyer_phone ~ '^[6-9][0-9]{9}$'),
  visit_date date not null,
  status public.visit_status not null default 'requested',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index visit_requests_buyer_idx on public.visit_requests (buyer_id, created_at desc);
create index visit_requests_agent_idx on public.visit_requests (agent_id, created_at desc);
create index visit_requests_owner_idx on public.visit_requests (owner_id, created_at desc);
create index visit_requests_listing_idx on public.visit_requests (listing_id);

alter table public.visit_requests enable row level security;
create policy "Visits: buyer, agent or owner reads" on public.visit_requests
for select to authenticated
using (buyer_id = (select auth.uid()) or owner_id = (select auth.uid())
       or agent_id = (select public.my_agent_id()) or (select public.is_admin()));
revoke insert, update, delete on public.visit_requests from anon, authenticated;

create function public.request_visit(p_listing text, p_name text, p_phone text, p_date date)
returns public.visit_requests
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  l public.listings;
  phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  result public.visit_requests;
begin
  if uid is null then
    raise exception 'Sign in to request a visit.' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2 or phone !~ '^[6-9][0-9]{9}$' or p_date is null then
    raise exception 'Enter your name, a valid Indian mobile and a visit date.' using errcode = '22023';
  end if;
  if p_date < (now() at time zone 'Asia/Kolkata')::date or p_date > current_date + 90 then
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
  insert into public.visit_requests (listing_id, agent_id, owner_id, buyer_id, buyer_name, buyer_phone, visit_date)
  values (p_listing, l.agent_id, l.owner_id, uid, trim(p_name), phone, p_date)
  returning * into result;
  return result;
end $$;

create function public.decide_visit(p_visit uuid, p_status public.visit_status)
returns public.visit_requests
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  result public.visit_requests;
begin
  update public.visit_requests v set status = p_status, decided_at = now()
  where v.id = p_visit
    and (
      (p_status in ('accepted', 'declined')
        and (v.agent_id = public.my_agent_id() or v.owner_id = uid or public.is_admin()))
      or (p_status = 'cancelled' and v.buyer_id = uid)
    )
  returning * into result;
  if not found then
    raise exception 'Visit not found or not yours to change.' using errcode = '42501';
  end if;
  return result;
end $$;

-- Reports (moderation) ---------------------------------------------------------------------
create table public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 2 and 200),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (listing_id, reporter_id)
);
create index listing_reports_status_idx on public.listing_reports (status, created_at desc);
create index listing_reports_reporter_idx on public.listing_reports (reporter_id);
alter table public.listing_reports enable row level security;
create policy "Reports: anyone signed in files one" on public.listing_reports
for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "Reports: reporter or admin reads" on public.listing_reports
for select to authenticated using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "Reports: admin reviews" on public.listing_reports
for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.listing_reports from anon;
revoke update on public.listing_reports from authenticated;
grant update (status) on public.listing_reports to authenticated;

-- Agent analytics --------------------------------------------------------------------------
create table public.agent_events (
  id bigint generated always as identity primary key,
  agent_id text not null references public.agents (id) on delete cascade,
  kind text not null check (kind in ('views', 'saves', 'whatsapp', 'call', 'share')),
  source text not null default 'direct' check (source in ('direct', 'ig', 'share')),
  listing_id text references public.listings (id) on delete set null,
  viewer_hash text,
  created_at timestamptz not null default now()
);
create index agent_events_agent_idx on public.agent_events (agent_id, kind, created_at desc);
create index agent_events_listing_idx on public.agent_events (listing_id);
alter table public.agent_events enable row level security;
revoke all on public.agent_events from anon, authenticated;

create function public.record_agent_event(p_agent text, p_kind text, p_source text default 'direct',
                                          p_listing text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer text := coalesce((select auth.uid())::text,
                          current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', 'anon');
  hash text := encode(extensions.digest(viewer || ':' || p_agent || ':' || p_kind, 'sha256'), 'hex');
begin
  if p_kind not in ('views', 'saves', 'whatsapp', 'call', 'share')
     or not exists (select 1 from public.agents where id = p_agent) then
    return;
  end if;
  -- Count each viewer once per agent, kind and 12 hours.
  if exists (select 1 from public.agent_events
             where agent_id = p_agent and kind = p_kind and viewer_hash = hash
               and created_at > now() - interval '12 hours') then
    return;
  end if;
  insert into public.agent_events (agent_id, kind, source, listing_id, viewer_hash)
  values (p_agent, p_kind, case when p_source in ('ig', 'share') then p_source else 'direct' end,
          (select id from public.listings where id = p_listing), hash);
end $$;

create function public.agent_stats(p_days int default 30)
returns table (kind text, source text, total bigint)
language sql stable security definer set search_path = '' as $$
  select e.kind, e.source, count(*)
  from public.agent_events e
  where e.agent_id = public.my_agent_id()
    and e.created_at > now() - make_interval(days => least(greatest(p_days, 1), 365))
  group by e.kind, e.source;
$$;

-- Admin tools -------------------------------------------------------------------------------
create function public.admin_set_plan(p_user uuid, p_plan public.plan_tier, p_days int default 30)
returns public.profiles language plpgsql security definer set search_path = '' as $$
declare result public.profiles;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update public.profiles set plan = p_plan,
    plan_expires_at = case when p_plan = 'free' then null else now() + make_interval(days => p_days) end
  where id = p_user returning * into result;
  return result;
end $$;

create function public.admin_feature_listing(p_listing text, p_days int default 30)
returns public.listings language plpgsql security definer set search_path = '' as $$
declare result public.listings;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update public.listings set featured_until = case when p_days > 0 then now() + make_interval(days => p_days) end
  where id = p_listing returning * into result;
  return result;
end $$;

create function public.admin_verify_agent(p_agent text, p_verified boolean default true)
returns public.agents language plpgsql security definer set search_path = '' as $$
declare result public.agents;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update public.agents set verified = p_verified, verified_at = case when p_verified then now() end
  where id = p_agent returning * into result;
  return result;
end $$;

create function public.admin_set_listing_status(p_listing text, p_status public.listing_status)
returns public.listings language plpgsql security definer set search_path = '' as $$
declare result public.listings;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update public.listings set status = p_status where id = p_listing returning * into result;
  return result;
end $$;

-- Function privileges: nothing callable by default, then open what the app needs.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.agent_follower_count(text),
  public.record_agent_event(text, text, text, text)
  to anon, authenticated;
grant execute on function
  public.request_location(text, text, text, boolean, text),
  public.decide_location_request(uuid, public.access_status, int),
  public.get_listing_location(text),
  public.get_listing_contact(text),
  public.request_visit(text, text, text, date),
  public.decide_visit(uuid, public.visit_status),
  public.agent_stats(int),
  public.become_agent(text, text, text),
  public.admin_set_plan(uuid, public.plan_tier, int),
  public.admin_feature_listing(text, int),
  public.admin_verify_agent(text, boolean),
  public.admin_set_listing_status(text, public.listing_status)
  to authenticated;
grant execute on function public.get_listing_location(text) to anon;
-- Helpers used inside RLS policies must stay callable by API roles.
grant execute on function public.is_admin(), public.my_agent_id(), public.is_real_user(),
  public.is_privileged()
  to anon, authenticated;
-- Called from the listings trigger as the signed-in user; both only answer for the caller.
grant execute on function public.listing_limit(uuid), public.active_listing_count(uuid) to authenticated;
