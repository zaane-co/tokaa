-- Website posts: changelog entries and blog guides, written in the dashboard.
create table public.site_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('changelog', 'guide')),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  summary text not null default '',
  body text not null default '',          -- markdown
  tag text not null default '',           -- e.g. New, Improved, Fixed, Growth
  cover_url text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index site_posts_kind_pub on public.site_posts (kind, status, published_at desc);

-- Read and written only by the server (service role), like every other table.
alter table public.site_posts enable row level security;
