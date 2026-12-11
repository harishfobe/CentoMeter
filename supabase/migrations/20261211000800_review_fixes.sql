-- Fixes from the security review.

-- 1. Guest (anonymous) sessions may browse but not use per-person limits.
create or replace function public.require_real_user(action text)
returns uuid language plpgsql stable set search_path = '' as $$
begin
  if not public.is_real_user() then
    raise exception 'Sign in to %.', action using errcode = '42501';
  end if;
  return (select auth.uid());
end $$;
grant execute on function public.require_real_user(text) to authenticated;

-- Helper for policies that must not read listings.owner_id with the caller's privileges.
create function public.owns_listing(p_listing text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = p_listing and owner_id = (select auth.uid()));
$$;
grant execute on function public.owns_listing(text) to authenticated;

-- 2 & 6 & 7. Plan limits: ignore the row being upserted, lock per owner, and count listings
-- marked sold/rented in the last 30 days so "sold" can't be used to post endlessly.
create or replace function public.active_listing_count(p_user uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.listings
  where owner_id = p_user
    and (status in ('available', 'reserved')
         or (status in ('sold', 'rented') and updated_at > now() - interval '30 days'))
    and (p_user = (select auth.uid()) or (select auth.uid()) is null);
$$;

create or replace function public.protect_listing()
returns trigger language plpgsql set search_path = '' as $$
declare
  privileged boolean := public.is_privileged();
  uid uuid := (select auth.uid());
  over_limit boolean;
begin
  if tg_op = 'INSERT' then
    if not privileged then
      new.owner_id := uid;
      new.is_sample := false;
      new.featured_until := null;
      new.posted_at := now();
      new.approx_lat := null;
      new.approx_lng := null;
      if new.status not in ('available', 'reserved', 'archived') then
        new.status := 'available';
      end if;
      if new.agent_id is not null and new.agent_id is distinct from public.my_agent_id() then
        raise exception 'You can only post listings under your own agent profile.' using errcode = '42501';
      end if;
    end if;
    if new.agent_id is not null then
      new.seller := 'Agent';
      new.lat := null;
      new.lng := null;
      new.confirmed_at := coalesce(new.confirmed_at, now());
    elsif new.seller = 'Agent' then
      new.seller := 'Owner';
    end if;
    -- An upsert of an existing row fires this INSERT trigger too; it is an edit, not a new listing.
    if new.status in ('available', 'reserved') and new.owner_id is not null and not privileged
       and not exists (select 1 from public.listings where id = new.id) then
      perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 44));
      over_limit := public.active_listing_count(new.owner_id) >= coalesce(public.listing_limit(new.owner_id), 1);
      if over_limit then
        raise exception 'Your plan allows % active listing(s). Archive one or upgrade your package.',
          coalesce(public.listing_limit(new.owner_id), 1) using errcode = 'P0001';
      end if;
    end if;
    return new;
  end if;

  if not privileged then
    new.owner_id := old.owner_id;
    new.agent_id := old.agent_id;
    new.is_sample := old.is_sample;
    new.featured_until := old.featured_until;
    new.posted_at := old.posted_at;
    new.approx_lat := old.approx_lat;
    new.approx_lng := old.approx_lng;
    if old.status = 'removed' or new.status = 'removed' then
      new.status := old.status;
    end if;
    if old.agent_id is not null then
      new.lat := null;
      new.lng := null;
    elsif new.lat is distinct from old.lat or new.lng is distinct from old.lng then
      new.lat := old.lat;
      new.lng := old.lng;
    end if;
    if old.status not in ('available', 'reserved') and new.status in ('available', 'reserved') then
      perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 44));
      if public.active_listing_count(new.owner_id)
           - (case when old.status in ('sold', 'rented') and old.updated_at > now() - interval '30 days' then 1 else 0 end)
         >= coalesce(public.listing_limit(new.owner_id), 1) then
        raise exception 'Your plan allows % active listing(s). Archive one or upgrade your package.',
          coalesce(public.listing_limit(new.owner_id), 1) using errcode = 'P0001';
      end if;
    end if;
  end if;
  new.seller := case when new.agent_id is not null then 'Agent'::public.seller_role
                     when new.seller = 'Agent' then 'Owner'::public.seller_role
                     else new.seller end;
  return new;
end $$;

-- 3. Upserts on listing_private set listing_id in their UPDATE part.
grant update (listing_id) on public.listing_private to authenticated;
drop policy "Listing private: owner only" on public.listing_private;
create policy "Listing private: owner only" on public.listing_private
for all to authenticated
using ((select public.owns_listing(listing_id)))
with check ((select public.owns_listing(listing_id)));

-- 9. Keep the approximate point tied to the exact pin it was drawn from, and reuse the same
--    random direction and distance fraction so repeated changes can't be averaged out.
alter table public.listing_private
  add column approx_base_lat double precision,
  add column approx_base_lng double precision,
  add column approx_angle double precision,
  add column approx_fraction double precision;

create or replace function public.refresh_listing_point(p_listing text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  pv public.listing_private;
  angle double precision;
  frac double precision;
  dist double precision;
begin
  select * into l from public.listings where id = p_listing;
  if not found then return; end if;
  select * into pv from public.listing_private where listing_id = p_listing;

  if l.agent_id is null then
    if pv.exact_lat is not null then
      update public.listings set lat = pv.exact_lat, lng = pv.exact_lng,
             approx_lat = null, approx_lng = null
      where id = p_listing and (lat is distinct from pv.exact_lat or lng is distinct from pv.exact_lng
                                or approx_lat is not null);
    end if;
    return;
  end if;

  if pv.exact_lat is not null and (
       pv.approx_lat is null
       or pv.approx_radius_m is distinct from l.privacy_radius_m
       or (pv.approx_base_lat is not null and (pv.approx_base_lat, pv.approx_base_lng)
                                              is distinct from (pv.exact_lat, pv.exact_lng))) then
    angle := coalesce(pv.approx_angle, random() * 2 * pi());
    frac := coalesce(pv.approx_fraction, 0.2 + random() * 0.4);
    dist := l.privacy_radius_m * frac;
    update public.listing_private set
      approx_lat = pv.exact_lat + (cos(angle) * dist) / 111320,
      approx_lng = pv.exact_lng + (sin(angle) * dist) / (111320 * cos(radians(pv.exact_lat))),
      approx_radius_m = l.privacy_radius_m,
      approx_base_lat = pv.exact_lat,
      approx_base_lng = pv.exact_lng,
      approx_angle = angle,
      approx_fraction = frac
    where listing_id = p_listing
    returning * into pv;
  end if;

  update public.listings set
    lat = null, lng = null,
    approx_lat = case when l.privacy_mode = 'radius' then pv.approx_lat end,
    approx_lng = case when l.privacy_mode = 'radius' then pv.approx_lng end
  where id = p_listing;
end $$;
revoke execute on function public.refresh_listing_point(text) from public, anon, authenticated;

-- 8. Hide who owns which listing and which account runs which agent profile.
revoke select on public.listings from anon, authenticated;
grant select (id, agent_id, mode, type, subtype, title, city, locality, price, area, beds, baths,
              seller, contact_name, status, tag, image, photos, description, features, amenities,
              highlights, details, lat, lng, approx_lat, approx_lng, privacy_mode, privacy_radius_m,
              geog, featured_until, is_sample, posted_at, confirmed_at, created_at, updated_at)
  on public.listings to anon, authenticated;
revoke select on public.agents from anon, authenticated;
grant select (id, handle, name, avatar_url, instagram_url, bio, city, service_areas, languages,
              specialties, experience_years, verified, verified_at, whatsapp, response_time_mins,
              joined_at, cover_tone, closed_deals, rera_agent_no, is_sample, created_at, updated_at)
  on public.agents to anon, authenticated;

create function public.my_listings()
returns setof public.listings language sql stable security definer set search_path = '' as $$
  select * from public.listings where owner_id = (select auth.uid()) order by posted_at desc;
$$;
create function public.my_agent()
returns setof public.agents language sql stable security definer set search_path = '' as $$
  select * from public.agents where user_id = (select auth.uid());
$$;
revoke execute on function public.my_listings(), public.my_agent() from public, anon;
grant execute on function public.my_listings(), public.my_agent() to authenticated;

-- 1 (continued). Contact numbers, requests and reports need a real account.
create or replace function public.get_listing_contact(p_listing text)
returns table (contact_name text, phone text, whatsapp text)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_real_user('see contact details');
  l public.listings;
begin
  select * into l from public.listings
  where id = p_listing and (status in ('available', 'reserved') or owner_id = uid);
  if not found then return; end if;
  if l.owner_id is distinct from uid and not exists (
       select 1 from public.contact_reveals where user_id = uid and listing_id = p_listing) then
    perform pg_advisory_xact_lock(hashtextextended(uid::text, 45));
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

-- Prepend the real-account check to the request functions without restating their bodies.
do $$
declare fn text;
begin
  foreach fn in array array[
    'public.request_location(text, text, text, boolean, text, text, text, text)',
    'public.request_visit(text, text, text, date, text, text, text)'] loop
    execute format('alter function %s rename to %s', fn,
                   case when fn like '%request_location%' then 'request_location_core' else 'request_visit_core' end);
  end loop;
end $$;
revoke execute on function public.request_location_core(text, text, text, boolean, text, text, text, text),
  public.request_visit_core(text, text, text, date, text, text, text) from public, anon, authenticated;

create function public.request_location(p_listing text, p_name text, p_phone text,
                                        p_consent boolean, p_source text default 'direct',
                                        p_message text default null, p_budget text default null,
                                        p_timeline text default null)
returns public.location_requests language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_real_user('request the exact location');
  return public.request_location_core(p_listing, p_name, p_phone, p_consent, p_source,
                                      p_message, p_budget, p_timeline);
end $$;
create function public.request_visit(p_listing text, p_name text, p_phone text, p_date date,
                                     p_email text default null, p_slot text default null,
                                     p_method text default null)
returns public.visit_requests language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_real_user('request a visit');
  return public.request_visit_core(p_listing, p_name, p_phone, p_date, p_email, p_slot, p_method);
end $$;
revoke execute on function public.request_location(text, text, text, boolean, text, text, text, text),
  public.request_visit(text, text, text, date, text, text, text) from public, anon;
grant execute on function public.request_location(text, text, text, boolean, text, text, text, text),
  public.request_visit(text, text, text, date, text, text, text) to authenticated;

drop policy "Reports: anyone signed in files one" on public.listing_reports;
create policy "Reports: members file one" on public.listing_reports
for insert to authenticated with check (reporter_id = (select auth.uid()) and (select public.is_real_user()));
drop policy "Agent reports: anyone signed in files one" on public.agent_reports;
create policy "Agent reports: members file one" on public.agent_reports
for insert to authenticated with check (reporter_id = (select auth.uid()) and (select public.is_real_user()));
-- 10. Reporters choose only what they report and why; status starts as 'open'.
revoke insert on public.listing_reports, public.agent_reports from authenticated;
grant insert (listing_id, reason, details) on public.listing_reports to authenticated;
grant insert (agent_id, reason, details) on public.agent_reports to authenticated;

-- 10. Collection items can't be moved into someone else's collection.
drop policy "Collection items: own collection" on public.collection_items;
create policy "Collection items: own collection" on public.collection_items
as restrictive for all to authenticated
using (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = (select auth.uid())))
with check (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = (select auth.uid())));

-- 10. Don't publish the sign-up phone as the agent's WhatsApp without them choosing to.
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
  values (new.id, display_name, new.email,
          case when raw_phone ~ '^[6-9][0-9]{9}$' then raw_phone end,
          case when wants_agent then 'agent'::public.app_role else 'user'::public.app_role end);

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
    insert into public.agents (user_id, handle, name, city)
    values (new.id, candidate,
            case when char_length(display_name) >= 2 then display_name else 'CentoMeter agent' end,
            coalesce(nullif(meta ->> 'city', ''), 'Coimbatore'));
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
