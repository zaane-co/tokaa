-- Phases 2-8: account status + settings, contact fields, trigger public
-- replies, scheduled jobs (delays), human takeover.

-- connected_accounts ---------------------------------------------------------
alter table public.connected_accounts
  add column name                text,
  add column profile_picture_url text,
  add column status              text not null default 'active'
    check (status in ('active', 'token_error', 'disconnected')),
  add column status_detail       text,
  add column token_refreshed_at  timestamptz,
  add column fallback_enabled    boolean not null default false,
  add column fallback_message    text,
  add column sends_per_minute    integer not null default 30 check (sends_per_minute between 1 and 600);

-- contacts -------------------------------------------------------------------
alter table public.contacts
  add column email           text,
  add column phone           text,
  add column custom_fields   jsonb not null default '{}'::jsonb,
  add column human_takeover  boolean not null default false,
  add column first_seen_dm_at timestamptz;

-- triggers -------------------------------------------------------------------
alter table public.triggers
  add column name            text,
  add column public_replies  text[] not null default '{}';

-- message_logs: make outbound rate counting cheap ----------------------------
create index message_logs_rate_idx on public.message_logs (account_id, created_at)
  where direction = 'outbound' and status = 'sent';

-- scheduled_jobs: delay steps and rate-limited sends. Run by QStash (when
-- configured) or by the cron sweep; a job is claimed atomically before running.
create table public.scheduled_jobs (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null references public.connected_accounts (id) on delete cascade,
  contact_id       uuid not null references public.contacts (id) on delete cascade,
  flow_id          uuid not null references public.flows (id) on delete cascade,
  step_id          uuid not null references public.flow_steps (id) on delete cascade,
  run_at           timestamptz not null,
  status           text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed', 'cancelled')),
  attempts         integer not null default 0,
  error            text,
  created_at       timestamptz not null default now()
);
create index scheduled_jobs_account_id_idx on public.scheduled_jobs (account_id);
create index scheduled_jobs_due_idx on public.scheduled_jobs (run_at) where status = 'pending';

alter table public.scheduled_jobs enable row level security;
revoke all on public.scheduled_jobs from anon, authenticated;
