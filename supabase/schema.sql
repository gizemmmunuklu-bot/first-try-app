-- Influencer marketing app base schema
-- Run this in Supabase SQL Editor

create extension if not exists "pgcrypto";

create table if not exists public.company_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_name text not null,
  contact_name text,
  website text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.influencer_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  platform text not null,
  handle text not null unique,
  followers_count integer not null default 0 check (followers_count >= 0),
  category text,
  bio text,
  created_at timestamptz not null default now()
);

create table if not exists public.campaign_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.company_profiles(id) on delete cascade,
  influencer_id uuid not null references public.influencer_profiles(id) on delete cascade,
  title text not null,
  brief text,
  budget numeric(12,2) check (budget >= 0),
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'rejected', 'cancelled')
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_campaign_requests_company_id
  on public.campaign_requests(company_id);
create index if not exists idx_campaign_requests_influencer_id
  on public.campaign_requests(influencer_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_company_profiles_updated_at on public.company_profiles;
create trigger set_company_profiles_updated_at
before update on public.company_profiles
for each row execute procedure public.set_updated_at();

create or replace function public.handle_company_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.company_profiles (id, company_name, contact_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'company_name', 'Yeni Firma'),
    nullif(new.raw_user_meta_data ->> 'contact_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_company_profile();

alter table public.company_profiles enable row level security;
alter table public.influencer_profiles enable row level security;
alter table public.campaign_requests enable row level security;

drop policy if exists "company_profiles_select_own" on public.company_profiles;
create policy "company_profiles_select_own"
on public.company_profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "company_profiles_insert_own" on public.company_profiles;
create policy "company_profiles_insert_own"
on public.company_profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "company_profiles_update_own" on public.company_profiles;
create policy "company_profiles_update_own"
on public.company_profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "influencers_read_authenticated" on public.influencer_profiles;
create policy "influencers_read_authenticated"
on public.influencer_profiles
for select
to authenticated
using (true);

drop policy if exists "campaign_select_own_company" on public.campaign_requests;
create policy "campaign_select_own_company"
on public.campaign_requests
for select
to authenticated
using (auth.uid() = company_id);

drop policy if exists "campaign_insert_own_company" on public.campaign_requests;
create policy "campaign_insert_own_company"
on public.campaign_requests
for insert
to authenticated
with check (auth.uid() = company_id);

drop policy if exists "campaign_update_own_company" on public.campaign_requests;
create policy "campaign_update_own_company"
on public.campaign_requests
for update
to authenticated
using (auth.uid() = company_id)
with check (auth.uid() = company_id);
