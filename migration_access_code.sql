-- Create a simple key/value settings table for app-level configuration
create table if not exists public.app_settings (
  key text primary key,
  value text,
  updated_at timestamptz default now()
);
