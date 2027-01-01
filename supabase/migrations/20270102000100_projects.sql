-- Builder projects (src/lib/projectForm.js): public page, private contact numbers, saved
-- projects and site-visit requests. Rows are written only through post_project().

create function public.valid_project_options(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false
  else jsonb_array_length(p) between 1 and 6 and not exists (
    select 1 from jsonb_array_elements(p) o
    where case when jsonb_typeof(o) <> 'object'
        or jsonb_typeof(o -> 'label') is distinct from 'string'
        or jsonb_typeof(o -> 'area') is distinct from 'number'
        or jsonb_typeof(o -> 'areaMax') is distinct from 'number'
        or jsonb_typeof(o -> 'price') is distinct from 'number'
        or (o ? 'priceMax' and jsonb_typeof(o -> 'priceMax') <> 'number') then true
      else char_length(o ->> 'label') not between 1 and 30
        or (o ->> 'area')::numeric not between 100 and 100000000
        or (o ->> 'areaMax')::numeric not between (o ->> 'area')::numeric and 100000000
        or (o ->> 'price')::numeric not between 100000 and 10000000000
        or coalesce((o ->> 'priceMax')::numeric, (o ->> 'price')::numeric)
             not between (o ->> 'price')::numeric and 10000000000 end
  ) end;
$$;

create table public.projects (
  id text primary key check (id ~ '^prj-my-[a-z0-9-]{8,64}$'),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  image text not null check (image in ('apartment', 'villa', 'land')),
  kind text not null check (char_length(kind) between 2 and 40),
  name text not null check (char_length(name) between 2 and 120),
  builder text not null check (char_length(builder) between 2 and 80),
  city text not null check (char_length(city) between 2 and 60),
  locality text not null check (char_length(locality) between 1 and 120),
  lat double precision not null check (lat between 6 and 38),
  lng double precision not null check (lng between 68 and 98),
  status text not null check (char_length(status) between 2 and 60),
  units text not null check (char_length(units) between 2 and 40),
  land text not null check (char_length(land) between 2 and 40),
  options jsonb not null check (public.valid_project_options(options)),
  approvals text[] not null default '{}' check (approvals <@ array['RERA', 'DTCP']),
  facts jsonb not null default '[]'
    check (jsonb_typeof(facts) = 'array' and pg_column_size(facts) < 4000),
  amenities text[] not null default '{}' check (cardinality(amenities) <= 60),
  about text not null default '' check (char_length(about) <= 4000),
  photos text[] not null check (cardinality(photos) between 1 and 4),
  -- Moderation only; what the builder calls the status is in "status".
  state text not null default 'live' check (state in ('live', 'removed')),
  posted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_owner_idx on public.projects (owner_id);
create index projects_city_idx on public.projects (city, posted_at desc) where state = 'live';
create trigger projects_touch before update on public.projects
for each row execute function public.touch_updated_at();

create table public.project_private (
  project_id text primary key references public.projects (id) on delete cascade,
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  whatsapp text not null check (whatsapp ~ '^[6-9][0-9]{9}$')
);

create table public.project_contact_reveals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id text not null references public.projects (id) on delete cascade,
  revealed_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index project_contact_reveals_project_idx on public.project_contact_reveals (project_id);

create table public.saved_projects (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  project_id text not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index saved_projects_project_idx on public.saved_projects (project_id);

-- A visit is for a listing or for a project, never both.
alter table public.visit_requests alter column listing_id drop not null;
alter table public.visit_requests
  add column project_id text references public.projects (id) on delete cascade,
  add constraint visit_requests_one_target check (num_nonnulls(listing_id, project_id) = 1);
create index visit_requests_project_idx on public.visit_requests (project_id);

alter table public.projects enable row level security;
alter table public.project_private enable row level security;
alter table public.project_contact_reveals enable row level security;
alter table public.saved_projects enable row level security;

create policy "Projects: public read" on public.projects for select to anon, authenticated
using (state = 'live' or owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "Projects: owner deletes" on public.projects for delete to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "Own rows" on public.saved_projects for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.projects, public.project_private, public.project_contact_reveals,
  public.saved_projects from anon, authenticated;
-- owner_id stays out of the public columns, as on listings.
grant select (id, image, kind, name, builder, city, locality, lat, lng, status, units, land,
              options, approvals, facts, amenities, about, photos, posted_at)
  on public.projects to anon, authenticated;
grant delete on public.projects to authenticated;
grant select, insert, update, delete on public.saved_projects to authenticated;

-- Post one project with its contact numbers in a single step. Sending the same id again
-- (after a lost connection) returns the project that was already saved.
create function public.post_project(p_project jsonb, p_phone text, p_whatsapp text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_real_user('post a project');
  pid text := p_project ->> 'id';
  owner uuid;
  phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  wa text := right(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'), 10);
  pics text[] := array(select jsonb_array_elements_text(p_project -> 'photos'));
begin
  select p.owner_id into owner from public.projects p where p.id = pid;
  if owner = uid then return pid; end if;
  if phone !~ '^[6-9][0-9]{9}$' or (wa <> '' and wa !~ '^[6-9][0-9]{9}$') then
    raise exception 'Enter a valid 10-digit phone number.' using errcode = '22023';
  end if;
  if char_length(trim(coalesce(p_project ->> 'name', ''))) not between 2 and 120
     or char_length(trim(coalesce(p_project ->> 'builder', ''))) not between 2 and 80 then
    raise exception 'Enter the project and builder names.' using errcode = '22023';
  end if;
  if not public.valid_project_options(p_project -> 'options') then
    raise exception 'Check the sizes and prices.' using errcode = '22023';
  end if;
  -- Only photos this person uploaded to their own folder.
  if cardinality(pics) not between 1 and 4 or exists (
       select 1 from unnest(pics) u
       where u !~ ('^https://[a-z0-9.-]+/storage/v1/object/public/listing-photos/' || uid || '/[^?#]+$')) then
    raise exception 'Add one to four uploaded photos.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 46));
  if not public.is_admin()
     and (select count(*) from public.projects p where p.owner_id = uid) >= 10 then
    raise exception 'You can have 10 projects at a time. Remove one first.' using errcode = 'P0001';
  end if;
  insert into public.projects (id, owner_id, image, kind, name, builder, city, locality, lat, lng,
                               status, units, land, options, approvals, facts, amenities, about, photos)
  values (pid, uid, p_project ->> 'image', p_project ->> 'kind', trim(p_project ->> 'name'),
          trim(p_project ->> 'builder'), trim(p_project ->> 'city'), trim(p_project ->> 'locality'),
          (p_project -> 'point' ->> 0)::double precision, (p_project -> 'point' ->> 1)::double precision,
          p_project ->> 'status', p_project ->> 'units', p_project ->> 'land', p_project -> 'options',
          array(select jsonb_array_elements_text(coalesce(p_project -> 'approvals', '[]'))),
          coalesce(p_project -> 'facts', '[]'),
          array(select left(a, 60) from jsonb_array_elements_text(coalesce(p_project -> 'amenities', '[]')) a),
          coalesce(p_project ->> 'about', ''), pics);
  insert into public.project_private (project_id, phone, whatsapp)
  values (pid, phone, coalesce(nullif(wa, ''), phone));
  return pid;
end $$;

create function public.my_project_ids()
returns setof text language sql stable security definer set search_path = '' as $$
  select id from public.projects where owner_id = (select auth.uid());
$$;

-- Builder numbers need a login and count towards a daily limit, like listing contacts.
create function public.get_project_contact(p_project text)
returns table (phone text, whatsapp text)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_real_user('see contact details');
  owner uuid;
begin
  select p.owner_id into owner from public.projects p
  where p.id = p_project and (p.state = 'live' or p.owner_id = uid);
  if not found then return; end if;
  if owner <> uid and not exists (select 1 from public.project_contact_reveals r
                                  where r.user_id = uid and r.project_id = p_project) then
    perform pg_advisory_xact_lock(hashtextextended(uid::text, 47));
    if (select count(*) from public.project_contact_reveals r
        where r.user_id = uid and r.revealed_at > now() - interval '24 hours') >= 60 then
      raise exception 'Daily contact limit reached. Try again tomorrow.' using errcode = 'P0001';
    end if;
    insert into public.project_contact_reveals (user_id, project_id) values (uid, p_project)
    on conflict do nothing;
  end if;
  return query select v.phone, v.whatsapp from public.project_private v where v.project_id = p_project;
end $$;

-- Same checks and shared daily limit as request_visit.
create function public.request_project_visit(
  p_project text, p_name text, p_phone text, p_date date,
  p_email text default null, p_slot text default null, p_method text default null)
returns public.visit_requests language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_real_user('request a visit');
  owner uuid;
  phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  email text := nullif(trim(p_email), '');
  today date := (now() at time zone 'Asia/Kolkata')::date;
  result public.visit_requests;
begin
  if char_length(coalesce(trim(p_name), '')) < 2 or phone !~ '^[6-9][0-9]{9}$' or p_date is null then
    raise exception 'Enter your name, a valid Indian mobile and a visit date.' using errcode = '22023';
  end if;
  if email is not null and email !~ '^\S+@\S+\.\S+$' then
    raise exception 'Enter a valid email address or leave it blank.' using errcode = '22023';
  end if;
  if p_date < today or p_date > today + 90 then
    raise exception 'Choose a visit date within the next 90 days.' using errcode = '22023';
  end if;
  select p.owner_id into owner from public.projects p where p.id = p_project and p.state = 'live';
  if not found then
    raise exception 'This project is not accepting visits.' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 43));
  if (select count(*) from public.visit_requests v
      where v.buyer_id = uid and v.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'Daily visit request limit reached. Try tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.visit_requests (project_id, owner_id, buyer_id, buyer_name, buyer_phone,
                                     visit_date, buyer_email, time_slot, contact_method)
  values (p_project, owner, uid, trim(p_name), phone, p_date, email,
          nullif(left(trim(p_slot), 40), ''),
          case when p_method in ('WhatsApp', 'Phone', 'Email') then p_method end)
  returning * into result;
  return result;
end $$;

create function public.admin_set_project_state(p_project text, p_state text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update public.projects set state = p_state where id = p_project;
end $$;

revoke execute on function public.valid_project_options(jsonb),
  public.post_project(jsonb, text, text), public.my_project_ids(),
  public.get_project_contact(text),
  public.request_project_visit(text, text, text, date, text, text, text),
  public.admin_set_project_state(text, text) from public, anon;
grant execute on function public.post_project(jsonb, text, text), public.my_project_ids(),
  public.get_project_contact(text),
  public.request_project_visit(text, text, text, date, text, text, text),
  public.admin_set_project_state(text, text) to authenticated;
