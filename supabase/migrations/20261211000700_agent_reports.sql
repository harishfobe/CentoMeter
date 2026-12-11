-- Reports about agent profiles, mirroring listing reports.
create table public.agent_reports (
  id uuid primary key default gen_random_uuid(),
  agent_id text not null references public.agents (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 2 and 200),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (agent_id, reporter_id)
);
create index agent_reports_status_idx on public.agent_reports (status, created_at desc);
create index agent_reports_reporter_idx on public.agent_reports (reporter_id);

alter table public.agent_reports enable row level security;
create policy "Agent reports: anyone signed in files one" on public.agent_reports
for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "Agent reports: reporter or admin reads" on public.agent_reports
for select to authenticated using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "Agent reports: admin reviews" on public.agent_reports
for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.agent_reports from anon, authenticated;
grant select, insert on public.agent_reports to authenticated;
grant update (status) on public.agent_reports to authenticated;
