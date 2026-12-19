-- WEP SOLUTION database setup
-- Run this entire script in Supabase > SQL Editor.
-- Public visitors can INSERT inquiries only. Only allow-listed admins can read/update them.

create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 90),
  phone text not null check (char_length(phone) between 7 and 30),
  business_type text not null,
  service text not null,
  message text check (message is null or char_length(message) <= 1500),
  source text not null default 'website',
  status text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.admin_users enable row level security;

-- Anyone can submit a new lead. They cannot read, update or delete leads.
drop policy if exists "Public can submit inquiries" on public.leads;
create policy "Public can submit inquiries"
on public.leads for insert
to anon, authenticated
with check (
  status = 'new'
  and source = 'website'
  and char_length(name) between 2 and 90
  and char_length(phone) between 7 and 30
  and (message is null or char_length(message) <= 1500)
);

-- Only users explicitly added to admin_users can view and manage inquiries.
drop policy if exists "Admins can read inquiries" on public.leads;
create policy "Admins can read inquiries"
on public.leads for select
to authenticated
using (
  exists (select 1 from public.admin_users au where au.user_id = auth.uid())
);

drop policy if exists "Admins can update inquiries" on public.leads;
create policy "Admins can update inquiries"
on public.leads for update
to authenticated
using (
  exists (select 1 from public.admin_users au where au.user_id = auth.uid())
)
with check (
  exists (select 1 from public.admin_users au where au.user_id = auth.uid())
);

-- Keep the admin allow-list private: admins may read their own membership only.
drop policy if exists "Admins can read own membership" on public.admin_users;
create policy "Admins can read own membership"
on public.admin_users for select
to authenticated
using (user_id = auth.uid());

-- Do not create public SELECT/UPDATE/DELETE policies for leads.
-- After creating an Auth user in Supabase Dashboard, run this with that user's UUID:
-- insert into public.admin_users (user_id) values ('PASTE_AUTH_USER_UUID_HERE');
