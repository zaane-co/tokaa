-- Scheduled Instagram posts (feed photo, carousel, reel, story).
create table public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.connected_accounts (id) on delete cascade,
  kind text not null check (kind in ('post', 'reel', 'story')),
  caption text not null default '',
  -- [{ "url": "...", "path": "...", "type": "image" | "video" }]; 2+ items on a post = carousel
  media jsonb not null default '[]'::jsonb,
  publish_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('draft', 'scheduled', 'publishing', 'published', 'failed')),
  container_id text,
  ig_media_id text,
  permalink text,
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index scheduled_posts_account_idx on public.scheduled_posts (account_id, publish_at);
create index scheduled_posts_due_idx on public.scheduled_posts (publish_at) where status in ('scheduled', 'publishing');

alter table public.scheduled_posts enable row level security;
revoke all on public.scheduled_posts from anon, authenticated;

-- Public bucket: Instagram fetches the files from these URLs when publishing.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 52428800, array['image/jpeg', 'video/mp4', 'video/quicktime'])
on conflict (id) do nothing;
