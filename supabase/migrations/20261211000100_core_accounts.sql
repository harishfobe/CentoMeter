-- CentoMeter core: extensions, enums, helpers, profiles and agents.

create extension if not exists postgis with schema extensions;
create extension if not exists citext with schema extensions;

create type public.app_role as enum ('user', 'agent', 'admin');
create type public.plan_tier as enum ('free', 'featured', 'agent');

-- Profiles: one row per auth user. Role and plan are server-managed.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  email text,
  phone text check (phone is null or phone ~ '^[6-9][0-9]{9}$'),
  photo_url text check (photo_url is null or char_length(photo_url) <= 500),
  role public.app_role not null default 'user',
  plan public.plan_tier not null default 'free',
  plan_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Private account details. Role and plan change only through admin functions.';

-- Generic updated_at trigger.
create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

-- Role helpers (security definer so policies can read profiles without recursion).
create function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Agents: public professional profile. Demo agents have no user_id.
create table public.agents (
  id text primary key default gen_random_uuid()::text,
  user_id uuid unique references public.profiles (id) on delete set null,
  handle extensions.citext not null unique
    check (handle::text ~ '^[a-z0-9][a-z0-9._]{2,29}$'),
  name text not null check (char_length(name) between 2 and 80),
  avatar_url text,
  instagram_url text check (instagram_url is null or instagram_url ~ '^https://'),
  bio text not null default '' check (char_length(bio) <= 600),
  city text not null,
  service_areas text[] not null default '{}',
  languages text[] not null default '{}',
  specialties text[] not null default '{}',
  experience_years int not null default 0 check (experience_years between 0 and 70),
  verified boolean not null default false,
  verified_at timestamptz,
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 20),
  response_time_mins int check (response_time_mins is null or response_time_mins between 1 and 10080),
  joined_at date not null default current_date,
  cover_tone text not null default 'zinc',
  closed_deals int not null default 0 check (closed_deals >= 0),
  rera_agent_no text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agents_city_idx on public.agents (city);
create trigger agents_touch before update on public.agents
for each row execute function public.touch_updated_at();

create function public.my_agent_id()
returns text language sql stable security definer set search_path = '' as $$
  select id from public.agents where user_id = (select auth.uid());
$$;

-- New auth user -> profile (+ agent profile when they signed up as an agent).
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wants_agent boolean := meta ->> 'role' = 'agent';
  display_name text := left(coalesce(nullif(trim(meta ->> 'name'), ''),
                                     nullif(trim(meta ->> 'full_name'), ''),
                                     split_part(coalesce(new.email, ''), '@', 1),
                                     ''), 80);
  base_handle text;
  candidate text;
  n int := 0;
begin
  insert into public.profiles (id, name, email, phone, role)
  values (
    new.id,
    display_name,
    new.email,
    case when right(coalesce(new.phone, ''), 10) ~ '^[6-9][0-9]{9}$'
         then right(new.phone, 10) end,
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
    insert into public.agents (user_id, handle, name, city)
    values (new.id, candidate,
            case when char_length(display_name) >= 2 then display_name else 'CentoMeter agent' end,
            coalesce(nullif(meta ->> 'city', ''), 'Coimbatore'));
  end if;
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Keep email in sync when a user changes it.
create function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed
after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.handle_user_email_change();

-- Row level security
alter table public.profiles enable row level security;
alter table public.agents enable row level security;

create policy "Profiles: read own" on public.profiles
for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "Profiles: update own" on public.profiles
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Agents: public read" on public.agents
for select to anon, authenticated using (true);
create policy "Agents: owner updates" on public.agents
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Column-level privileges: users can edit only their own descriptive fields.
-- Admin changes (verification, plans, roles) go through admin_* functions or the dashboard.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, phone, photo_url) on public.profiles to authenticated;

revoke insert, update, delete on public.agents from anon, authenticated;
grant update (name, avatar_url, instagram_url, bio, city, service_areas, languages,
              specialties, experience_years, whatsapp, response_time_mins, cover_tone,
              rera_agent_no)
  on public.agents to authenticated;

-- Become an agent after signing up as a buyer.
create function public.become_agent(p_handle text, p_name text, p_city text)
returns public.agents language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  result public.agents;
begin
  if uid is null or coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in with an account to create an agent profile.' using errcode = '42501';
  end if;
  if exists (select 1 from public.agents where user_id = uid) then
    select * into result from public.agents where user_id = uid;
    return result;
  end if;
  insert into public.agents (user_id, handle, name, city)
  values (uid, lower(trim(p_handle)), trim(p_name), trim(p_city))
  returning * into result;
  update public.profiles set role = 'agent' where id = uid and role = 'user';
  return result;
end $$;
