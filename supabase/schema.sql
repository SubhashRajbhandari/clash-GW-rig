-- Run this once in your Supabase Project -> SQL Editor

create table if not exists public.discord_accounts (
  id uuid primary key default gen_random_uuid(),
  label text,
  username text unique not null,
  password text not null,
  enabled boolean not null default true,
  cookies jsonb not null default '[]'::jsonb,
  local_storage jsonb not null default '{}'::jsonb,
  session_saved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep RLS enabled; the test runner uses SUPABASE_SERVICE_ROLE_KEY
alter table public.discord_accounts enable row level security;
