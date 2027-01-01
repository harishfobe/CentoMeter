# Backend (Supabase)

CentoMeter runs on the Supabase project `phspemzjpdgipnicgqft` (region ap-south-1).
Everything in the database is defined by the files in `supabase/migrations`, applied in
filename order. `supabase/seed.sql` loads the demo agents and listings for a fresh database.

## How the app connects

- `.env.production` holds the project URL and publishable key, so `npm run build` talks to
  Supabase. Both values are meant to be public; row-level security protects the data.
- `npm run dev` uses the bundled demo data unless you copy `.env.example` to `.env.local`.
- Unit tests always use the demo data (`MODE=test`).
- All database calls live in `src/lib/backend.js`. `src/lib/catalog.js` loads public listings
  and agents. `src/lib/useBackendBridge.js` keeps the signed-in person's saved places, notes,
  collections, searches, follows and requests in sync.

## Data model

| Table | What it holds | Who can read |
| --- | --- | --- |
| `profiles` | Name, email, phone, photo, role (`user`/`agent`/`admin`), plan | The person, admins |
| `agents` | Public agent profile | Everyone |
| `listings` | Every listing. Owner listings carry their public pin; agent listings only an offset point when the agent chose “radius” | Everyone (live statuses), without the owner’s account id; owners load their own through `my_listings()` |
| `listing_private` | Exact pin, boundary, address, phone numbers | The listing owner only |
| `saved_listings`, `collections`, `collection_items`, `listing_notes`, `saved_searches`, `recent_views`, `agent_follows` | Buyer data | The person only |
| `location_requests`, `visit_requests` | Leads | The buyer and the agent/owner they are for |
| `projects` | Builder projects, written only through `post_project()` | Everyone, without the builder’s account id |
| `project_private` | Builder phone and WhatsApp numbers | `get_project_contact()` only |
| `saved_projects` | Projects a person saved | The person only |
| `listing_reports`, `agent_reports` | Moderation reports | The reporter and admins |
| `contact_reveals`, `project_contact_reveals`, `agent_events` | Rate limits and agent analytics | Server functions only |

Rules the database enforces (not the app):

- Exact pins of agent listings are returned only by `get_listing_location`, to the owner, an
  admin, or a buyer whose request is approved and not expired.
- Phone numbers are returned only by `get_listing_contact`, to signed-in people, for at most
  60 listings a day.
- Projects: at most 10 per account, one to four photos from the builder’s own folder, and the
  same daily limits for numbers (60) and visits (10, shared with listings).
- Location requests: one active per listing, 24 hours after a decline or revocation, five a day.
- Contact numbers, location and visit requests, and reports need a real account; guest
  (anonymous) sessions can't use them.
- Plans: free accounts keep 1 active listing, the agent plan 100. Listings marked sold or
  rented in the last 30 days still count. People cannot change their
  own role, plan, verified badge, featured flag or sample flag.

The Supabase security advisor lists the API functions (`request_location`, `get_listing_contact`,
`admin_*` and so on) as “security definer functions callable by users”. That is intended: each
one checks who is calling before it does anything.

## One-time setup in the Supabase dashboard

These settings cannot be made from migrations:

1. **Authentication → URL Configuration**: set the Site URL to the live app address and add it,
   plus `http://127.0.0.1:5173`, to Redirect URLs. Email links and Google sign-in return here.
2. **Authentication → Providers → Phone**: turn on and connect an SMS provider (MSG91, Twilio
   or similar). Sending SMS in India also needs DLT registration of your sender ID and template.
3. **Authentication → Providers → Google**: turn on with a Google Cloud OAuth client. In Google
   Cloud, add `https://phspemzjpdgipnicgqft.supabase.co/auth/v1/callback` as a redirect URI.
4. **Authentication → Emails → SMTP**: add your own SMTP sender before launch; the built-in
   sender is rate-limited and meant for testing.
5. **Authentication → Attack Protection**: turn on CAPTCHA for sign-up and sign-in.

## Admin tasks

Make yourself an admin once (SQL editor), then use the admin functions:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';

select public.admin_set_plan('<user id>', 'agent', 30);   -- after an Agent package payment
select public.admin_feature_listing('<listing id>', 30);  -- after a Featured payment
select public.admin_verify_agent('<agent id>', true);
select public.admin_set_listing_status('<listing id>', 'removed');  -- take down a listing
select * from public.listing_reports where status = 'open';
```

Before launch, remove the demo data:

```sql
delete from public.listings where is_sample;
delete from public.agents where is_sample;
```

## Changing the schema

Add a new file in `supabase/migrations` named `YYYYMMDDHHMMSS_description.sql`, then apply it
with the Supabase CLI (`supabase link --project-ref phspemzjpdgipnicgqft` once, then
`supabase db push`). Never edit a migration that has already been applied.
