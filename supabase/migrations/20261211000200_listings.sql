-- Listings, private location/contact data and the rules that protect them.

create type public.listing_mode as enum ('BUY', 'RENT');
create type public.property_type as enum
  ('Apartment', 'Independent House', 'Villa', 'Land', 'Commercial', 'PG');
create type public.seller_role as enum ('Owner', 'Agent', 'Builder');
create type public.listing_status as enum
  ('available', 'reserved', 'sold', 'rented', 'archived', 'removed');
create type public.privacy_mode as enum ('hidden', 'radius');

create function public.is_real_user()
returns boolean language sql stable set search_path = '' as $$
  select (select auth.uid()) is not null
     and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false;
$$;

-- True for the dashboard, migrations, seeds and security definer functions.
create function public.is_privileged()
returns boolean language sql stable set search_path = '' as $$
  select current_user not in ('anon', 'authenticated') or (select public.is_admin());
$$;

create table public.listings (
  id text primary key default gen_random_uuid()::text
    check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  owner_id uuid references public.profiles (id) on delete cascade,
  agent_id text references public.agents (id) on delete cascade,
  mode public.listing_mode not null,
  type public.property_type not null,
  subtype text,
  title text not null check (char_length(title) between 2 and 120),
  city text not null check (char_length(city) between 2 and 60),
  locality text not null check (char_length(locality) between 1 and 120),
  price numeric(14, 2) not null check (price > 0 and price < 1e12),
  area numeric(12, 2) not null check (area > 0 and area < 1e9),
  beds int not null default 0 check (beds between 0 and 50),
  baths int not null default 0 check (baths between 0 and 50),
  seller public.seller_role not null default 'Owner',
  contact_name text check (char_length(contact_name) <= 80),
  status public.listing_status not null default 'available',
  tag text check (char_length(tag) <= 40),
  image text check (char_length(image) <= 40),
  photos text[] not null default '{}' check (cardinality(photos) <= 20),
  description text not null default '' check (char_length(description) <= 4000),
  features text[] not null default '{}' check (cardinality(features) <= 60),
  amenities text[] not null default '{}' check (cardinality(amenities) <= 60),
  highlights text[] not null default '{}' check (cardinality(highlights) <= 20),
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) < 32000),
  -- Public map point. Exact only for owner/builder listings; agent listings never store it here.
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  approx_lat double precision check (approx_lat between -90 and 90),
  approx_lng double precision check (approx_lng between -180 and 180),
  privacy_mode public.privacy_mode not null default 'hidden',
  privacy_radius_m int not null default 500 check (privacy_radius_m between 100 and 5000),
  geog extensions.geography(Point, 4326) generated always as (
    case
      when lat is not null then extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
      when approx_lat is not null then extensions.st_setsrid(extensions.st_makepoint(approx_lng, approx_lat), 4326)::extensions.geography
    end
  ) stored,
  featured_until timestamptz,
  is_sample boolean not null default false,
  posted_at timestamptz not null default now(),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_point_pair check ((lat is null) = (lng is null)),
  constraint listings_approx_pair check ((approx_lat is null) = (approx_lng is null)),
  constraint listings_agent_point_private check (agent_id is null or lat is null),
  constraint listings_has_owner check (owner_id is not null or is_sample)
);

create index listings_browse_idx on public.listings (city, mode, status, posted_at desc);
create index listings_owner_idx on public.listings (owner_id);
create index listings_agent_idx on public.listings (agent_id);
create index listings_geog_idx on public.listings using gist (geog);
create index listings_type_price_idx on public.listings (type, price);
create trigger listings_touch before update on public.listings
for each row execute function public.touch_updated_at();

-- Private per-listing data: exact pin, boundary, address and phone numbers.
create table public.listing_private (
  listing_id text primary key references public.listings (id) on delete cascade,
  exact_lat double precision check (exact_lat between -90 and 90),
  exact_lng double precision check (exact_lng between -180 and 180),
  boundary jsonb check (boundary is null or jsonb_typeof(boundary) = 'array'),
  address text check (char_length(address) <= 300),
  contact_phone text check (contact_phone is null or contact_phone ~ '^[6-9][0-9]{9}$'),
  whatsapp text check (whatsapp is null or whatsapp ~ '^[6-9][0-9]{9}$'),
  approx_lat double precision,
  approx_lng double precision,
  approx_radius_m int,
  updated_at timestamptz not null default now(),
  constraint listing_private_point_pair check ((exact_lat is null) = (exact_lng is null))
);
create trigger listing_private_touch before update on public.listing_private
for each row execute function public.touch_updated_at();

-- Plan limits: free and featured accounts keep 1 active listing, agent plan 100.
create function public.listing_limit(p_user uuid)
returns int language sql stable security definer set search_path = '' as $$
  select case
    when p.role = 'admin' then 100000
    when p.plan = 'agent' and (p.plan_expires_at is null or p.plan_expires_at > now()) then 100
    else 1
  end
  from public.profiles p
  where p.id = p_user and (p_user = (select auth.uid()) or (select auth.uid()) is null);
$$;

create function public.active_listing_count(p_user uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.listings
  where owner_id = p_user and status in ('available', 'reserved')
    and (p_user = (select auth.uid()) or (select auth.uid()) is null);
$$;

-- Guard columns that only the server may set.
create function public.protect_listing()
returns trigger language plpgsql set search_path = '' as $$
declare
  privileged boolean := public.is_privileged();
  uid uuid := (select auth.uid());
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
    if new.status in ('available', 'reserved') and new.owner_id is not null and not privileged
       and public.active_listing_count(new.owner_id) >= coalesce(public.listing_limit(new.owner_id), 1) then
      raise exception 'Your plan allows % active listing(s). Archive one or upgrade your package.',
        public.listing_limit(new.owner_id) using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- UPDATE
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
      -- Owner pins are set through listing_private so both copies stay in step.
      new.lat := old.lat;
      new.lng := old.lng;
    end if;
    if old.status not in ('available', 'reserved') and new.status in ('available', 'reserved')
       and public.active_listing_count(new.owner_id) >= coalesce(public.listing_limit(new.owner_id), 1) then
      raise exception 'Your plan allows % active listing(s). Archive one or upgrade your package.',
        public.listing_limit(new.owner_id) using errcode = 'P0001';
    end if;
  end if;
  new.seller := case when new.agent_id is not null then 'Agent'::public.seller_role
                     when new.seller = 'Agent' then 'Owner'::public.seller_role
                     else new.seller end;
  return new;
end $$;

create trigger listings_protect before insert or update on public.listings
for each row execute function public.protect_listing();

-- Recompute the public point from private data.
create function public.refresh_listing_point(p_listing text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  pv public.listing_private;
  angle double precision;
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

  if pv.exact_lat is not null and (pv.approx_lat is null or pv.approx_radius_m is distinct from l.privacy_radius_m) then
    -- Offset 20-60% of the radius in a random direction, so the true pin is never at the centre.
    angle := random() * 2 * pi();
    dist := l.privacy_radius_m * (0.2 + random() * 0.4);
    update public.listing_private set
      approx_lat = pv.exact_lat + (cos(angle) * dist) / 111320,
      approx_lng = pv.exact_lng + (sin(angle) * dist) / (111320 * cos(radians(pv.exact_lat))),
      approx_radius_m = l.privacy_radius_m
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

create function public.on_listing_private_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_listing_point(new.listing_id);
  return null;
end $$;
create trigger listing_private_refresh
after insert or update of exact_lat, exact_lng on public.listing_private
for each row execute function public.on_listing_private_change();

create function public.on_listing_privacy_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_listing_point(new.id);
  return null;
end $$;
create trigger listings_privacy_refresh
after update of privacy_mode, privacy_radius_m on public.listings
for each row execute function public.on_listing_privacy_change();

-- RLS
alter table public.listings enable row level security;
alter table public.listing_private enable row level security;

create policy "Listings: public read" on public.listings
for select to anon, authenticated
using (status in ('available', 'reserved', 'sold', 'rented')
       or owner_id = (select auth.uid())
       or (select public.is_admin()));
create policy "Listings: members create" on public.listings
for insert to authenticated with check ((select public.is_real_user()) and owner_id = (select auth.uid()));
create policy "Listings: owner updates" on public.listings
for update to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()))
with check (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "Listings: owner deletes" on public.listings
for delete to authenticated using (owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "Listing private: owner only" on public.listing_private
for all to authenticated
using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())))
with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));

revoke all on public.listing_private from anon;
revoke insert, update on public.listing_private from authenticated;
grant insert (listing_id, exact_lat, exact_lng, boundary, address, contact_phone, whatsapp)
  on public.listing_private to authenticated;
grant update (exact_lat, exact_lng, boundary, address, contact_phone, whatsapp)
  on public.listing_private to authenticated;
