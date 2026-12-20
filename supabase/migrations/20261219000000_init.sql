-- Phase 0: core schema for the Instagram DM automation tool.
--
-- Access model: the app talks to these tables only from the server, with the
-- service role key. RLS is enabled on every table with NO policies, so the
-- anon and authenticated roles can read or write nothing directly.

-- ---------------------------------------------------------------------------
-- connected_accounts: one row per Instagram professional account.
-- access_token holds AES-256-GCM ciphertext (see src/lib/security/crypto.ts),
-- never a plain token.
-- ---------------------------------------------------------------------------
create table public.connected_accounts (
  id                    uuid primary key default gen_random_uuid(),
  instagram_account_id  text not null unique,  -- matches webhook entry.id
  username              text,
  access_token          text not null,
  token_expires_at      timestamptz,
  owner_user_id         uuid references auth.users (id) on delete set null,
  created_at            timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- contacts: Instagram users who interacted with one connected account.
-- instagram_scoped_id (IGSID) is unique per business account, not globally.
-- ---------------------------------------------------------------------------
create table public.contacts (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid not null references public.connected_accounts (id) on delete cascade,
  instagram_scoped_id  text not null,
  username             text,
  name                 text,
  tags                 text[] not null default '{}',
  is_following         boolean,
  last_interaction_at  timestamptz,
  created_at           timestamptz not null default now(),
  unique (account_id, instagram_scoped_id)
);
create index contacts_account_id_idx on public.contacts (account_id);
create index contacts_tags_idx on public.contacts using gin (tags);
create index contacts_last_interaction_idx on public.contacts (account_id, last_interaction_at desc);

-- ---------------------------------------------------------------------------
-- flows and flow_steps
-- ---------------------------------------------------------------------------
create table public.flows (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.connected_accounts (id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now()
);
create index flows_account_id_idx on public.flows (account_id);

create table public.flow_steps (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.connected_accounts (id) on delete cascade,
  flow_id     uuid not null references public.flows (id) on delete cascade,
  position    integer not null,
  type        text not null check (type in ('message', 'buttons', 'follow_gate', 'delay', 'add_tag', 'capture_input')),
  content     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (flow_id, position) deferrable initially deferred
);
create index flow_steps_account_id_idx on public.flow_steps (account_id);
create index flow_steps_flow_id_idx on public.flow_steps (flow_id);

-- ---------------------------------------------------------------------------
-- triggers: what starts a flow. post_id null means "any post".
-- ---------------------------------------------------------------------------
create table public.triggers (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.connected_accounts (id) on delete cascade,
  type        text not null check (type in ('comment_keyword', 'dm_keyword', 'story_reply', 'story_mention', 'welcome')),
  keywords    text[] not null default '{}',
  match_type  text not null default 'contains' check (match_type in ('contains', 'exact')),
  post_id     text,
  flow_id     uuid references public.flows (id) on delete set null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index triggers_account_id_idx on public.triggers (account_id);
create index triggers_lookup_idx on public.triggers (account_id, type) where is_active;

-- ---------------------------------------------------------------------------
-- conversations: where each contact is inside a flow.
-- ---------------------------------------------------------------------------
create table public.conversations (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null references public.connected_accounts (id) on delete cascade,
  contact_id       uuid not null references public.contacts (id) on delete cascade,
  current_flow_id  uuid references public.flows (id) on delete set null,
  current_step_id  uuid references public.flow_steps (id) on delete set null,
  state            jsonb not null default '{}'::jsonb,
  updated_at       timestamptz not null default now(),
  unique (account_id, contact_id)
);
create index conversations_account_id_idx on public.conversations (account_id);

-- ---------------------------------------------------------------------------
-- message_logs: every inbound and outbound message, plus failures.
-- ---------------------------------------------------------------------------
create table public.message_logs (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.connected_accounts (id) on delete cascade,
  contact_id  uuid references public.contacts (id) on delete set null,
  direction   text not null check (direction in ('inbound', 'outbound')),
  payload     jsonb not null default '{}'::jsonb,
  status      text not null,
  error       text,
  created_at  timestamptz not null default now()
);
create index message_logs_account_id_idx on public.message_logs (account_id, created_at desc);
create index message_logs_contact_id_idx on public.message_logs (contact_id);

-- ---------------------------------------------------------------------------
-- webhook_events: raw payloads exactly as Meta sent them.
-- account_id is filled in during processing (null when the entry ID does not
-- match a connected account, or when one payload spans several accounts).
-- ---------------------------------------------------------------------------
create table public.webhook_events (
  id            uuid primary key default gen_random_uuid(),
  account_id    uuid references public.connected_accounts (id) on delete set null,
  raw           jsonb not null,
  received_at   timestamptz not null default now(),
  processed_at  timestamptz,
  error         text,
  attempts      integer not null default 0  -- processing tries, capped by the sweep
);
create index webhook_events_account_id_idx on public.webhook_events (account_id, received_at desc);
create index webhook_events_pending_idx on public.webhook_events (received_at) where processed_at is null;

-- ---------------------------------------------------------------------------
-- processed_event_keys: idempotency ledger. Meta can deliver the same event
-- more than once (retries for up to 36 hours, duplicate comment events on
-- boosted posts). Each comment ID / message ID is claimed here exactly once.
-- ---------------------------------------------------------------------------
create table public.processed_event_keys (
  account_id  uuid not null references public.connected_accounts (id) on delete cascade,
  event_key   text not null,
  created_at  timestamptz not null default now(),
  primary key (account_id, event_key)
);

-- ---------------------------------------------------------------------------
-- Lock everything down: RLS on, no policies. Only the service role (which
-- bypasses RLS) can touch these tables.
-- ---------------------------------------------------------------------------
alter table public.connected_accounts   enable row level security;
alter table public.contacts             enable row level security;
alter table public.flows                enable row level security;
alter table public.flow_steps           enable row level security;
alter table public.triggers             enable row level security;
alter table public.conversations        enable row level security;
alter table public.message_logs         enable row level security;
alter table public.webhook_events       enable row level security;
alter table public.processed_event_keys enable row level security;

revoke all on all tables in schema public from anon, authenticated;
