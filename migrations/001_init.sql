create table if not exists workspaces (
  id text primary key,
  created_at timestamptz not null default now(),
  seeded_at timestamptz
);

create table if not exists sites (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  url text not null,
  name text not null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (workspace_id, url)
);

create table if not exists scans (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  site_id text references sites(id) on delete set null,
  url text not null,
  status text not null,
  score integer,
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists alerts (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  site_id text not null references sites(id) on delete cascade,
  scan_id text not null,
  kind text not null,
  summary_de text not null,
  summary_en text not null,
  created_at timestamptz not null default now()
);

create table if not exists waitlist (
  id text primary key,
  email text not null,
  name text,
  company text,
  plan text,
  message text,
  created_at timestamptz not null default now()
);

create table if not exists rate_limits (
  key text primary key,
  count integer not null,
  window_start timestamptz not null
);

create index if not exists sites_workspace_idx on sites (workspace_id, created_at desc);
create index if not exists scans_workspace_idx on scans (workspace_id, created_at desc);
create index if not exists scans_site_idx on scans (site_id, created_at desc);
create index if not exists alerts_workspace_idx on alerts (workspace_id, created_at desc);
