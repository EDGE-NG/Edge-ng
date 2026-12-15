-- =============================================================================
-- Edge: early-access waitlist (landing page "Get early access", PR #97).
--
-- While Edge is "coming soon", visitors leave an email instead of signing up.
-- The landing page posts it to /api/waitlist (web/lib/waitlist.ts), which
-- inserts with ON CONFLICT (email) DO NOTHING, so joining twice changes
-- nothing and the reply never reveals whether an address is already listed.
--
--   email       lower-cased, at most 254 characters, one row per address
--   source      where the visitor came from (?ref= / ?utm_source= on the
--               landing page link, e.g. x, instagram, tiktok), or null
--
-- Visitors aren't signed in, so rows have no user id: a deliberate exception
-- to "every query filters by the user's id". The server only inserts.
--
-- Personal data (emails). Server only: row-level security is on with no
-- policies, and browsers' API roles have no grants at all, so the list can't
-- be read or written through Supabase's public API even if a policy is added
-- by mistake. Additive; safe to apply on the live database.
-- =============================================================================

create table public.waitlist (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique
                check (email = lower(email) and char_length(email) between 3 and 254),
  source      text check (source ~ '^[a-z0-9_-]{1,32}$'),
  created_at  timestamptz not null default now()
);

alter table public.waitlist enable row level security;
revoke all on table public.waitlist from public, anon, authenticated;

comment on table public.waitlist is
  'Early-access waitlist emails from the landing page. Server only; no user id (visitors are signed out).';
