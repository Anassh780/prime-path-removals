-- ---------------------------------------------------------------------------
-- Prime House Removals — Admin Operations Migration
-- Optional columns for order management (quoted price, assigned crew, notes).
-- Safe to run multiple times (idempotent).
-- ---------------------------------------------------------------------------

alter table public.quote_requests
  add column if not exists quoted_price  text,
  add column if not exists assigned_crew text,
  add column if not exists admin_notes   text,
  add column if not exists updated_at    timestamptz;

alter table public.contact_messages
  add column if not exists admin_notes   text,
  add column if not exists updated_at    timestamptz;
