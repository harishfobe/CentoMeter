-- Explicit Data API privileges. This project does not grant table access to API roles by
-- default, so each table gets exactly what the app needs; RLS then filters the rows.

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

grant select on public.listings, public.agents to anon, authenticated;
grant insert, update, delete on public.listings to authenticated;

grant select on public.profiles to authenticated;

grant select, delete on public.listing_private to authenticated;

grant select, insert, update, delete on
  public.saved_listings, public.collections, public.collection_items, public.listing_notes,
  public.saved_searches, public.recent_views, public.agent_follows
  to authenticated;

grant select on public.location_requests, public.visit_requests to authenticated;
grant select, insert on public.listing_reports to authenticated;
-- contact_reveals and agent_events stay server-only (reached through functions).
