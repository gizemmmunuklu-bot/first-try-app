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

-- ---------------------------------------------------------------------------
-- New base tables used by mobile app screens (Profil, Firmalar, Kesfet)
-- ---------------------------------------------------------------------------

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  account_type text,
  profile_completed boolean not null default false,
  company_name text,
  bio text,
  influencer_platforms text[] not null default '{}',
  followers_count integer not null default 0 check (followers_count >= 0),
  age_range text,
  content_categories text[] not null default '{}',
  ad_preferences text,
  price_range_min numeric(12,2),
  price_range_max numeric(12,2),
  ad_type text,
  special_criteria text,
  sector text,
  budget_range_min numeric(12,2),
  budget_range_max numeric(12,2),
  target_audience text,
  campaign_type text,
  location text,
  campaign_duration text,
  expected_engagement text,
  min_followers integer not null default 0 check (min_followers >= 0),
  preferred_platform text,
  content_style text,
  trust_score numeric(4,2),
  agency_services text,
  represented_categories text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles
  add column if not exists avatar_url text,
  add column if not exists profile_completed boolean not null default false,
  add column if not exists influencer_platforms text[] not null default '{}',
  add column if not exists age_range text,
  add column if not exists content_categories text[] not null default '{}',
  add column if not exists ad_preferences text,
  add column if not exists price_range_min numeric(12,2),
  add column if not exists price_range_max numeric(12,2),
  add column if not exists ad_type text,
  add column if not exists special_criteria text,
  add column if not exists sector text,
  add column if not exists budget_range_min numeric(12,2),
  add column if not exists budget_range_max numeric(12,2),
  add column if not exists target_audience text,
  add column if not exists campaign_type text,
  add column if not exists location text,
  add column if not exists campaign_duration text,
  add column if not exists expected_engagement text,
  add column if not exists min_followers integer not null default 0,
  add column if not exists preferred_platform text,
  add column if not exists content_style text,
  add column if not exists trust_score numeric(4,2),
  add column if not exists agency_services text,
  add column if not exists represented_categories text[] not null default '{}';

alter table public.user_profiles
  alter column account_type drop default;

alter table public.user_profiles
  alter column account_type drop not null;

alter table public.user_profiles
  drop constraint if exists user_profiles_account_type_check;
alter table public.user_profiles
  add constraint user_profiles_account_type_check
  check (account_type in ('advertiser', 'influencer', 'agency') or account_type is null);

alter table public.user_profiles
  drop constraint if exists user_profiles_ad_type_check;
alter table public.user_profiles
  add constraint user_profiles_ad_type_check
  check (ad_type in ('story', 'post', 'link', 'all') or ad_type is null);

alter table public.user_profiles
  drop constraint if exists user_profiles_trust_score_check;
alter table public.user_profiles
  add constraint user_profiles_trust_score_check
  check (trust_score is null or (trust_score >= 0 and trust_score <= 10));

alter table public.user_profiles
  drop constraint if exists user_profiles_followers_count_check;
alter table public.user_profiles
  add constraint user_profiles_followers_count_check
  check (followers_count >= 0);

alter table public.user_profiles
  drop constraint if exists user_profiles_min_followers_check;
alter table public.user_profiles
  add constraint user_profiles_min_followers_check
  check (min_followers >= 0);

alter table public.user_profiles
  drop constraint if exists user_profiles_price_range_check;
alter table public.user_profiles
  add constraint user_profiles_price_range_check
  check (
    price_range_min is null
    or price_range_max is null
    or price_range_min <= price_range_max
  );

alter table public.user_profiles
  drop constraint if exists user_profiles_budget_range_check;
alter table public.user_profiles
  add constraint user_profiles_budget_range_check
  check (
    budget_range_min is null
    or budget_range_max is null
    or budget_range_min <= budget_range_max
  );

create table if not exists public.discovery_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.user_profiles(id) on delete cascade,
  title text not null,
  description text not null,
  media_type text not null default 'photo' check (media_type in ('photo', 'video')),
  media_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_profiles_account_type
  on public.user_profiles(account_type);
create index if not exists idx_discovery_posts_created_at
  on public.discovery_posts(created_at desc);
create index if not exists idx_discovery_posts_author_id
  on public.discovery_posts(author_id);

drop trigger if exists set_user_profiles_updated_at on public.user_profiles;
create trigger set_user_profiles_updated_at
before update on public.user_profiles
for each row execute procedure public.set_updated_at();

create or replace function public.handle_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (
    id,
    full_name,
    account_type,
    company_name,
    profile_completed
  )
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'contact_name', ''),
    case
      when new.raw_user_meta_data ->> 'account_type' in ('advertiser', 'influencer', 'agency')
      then new.raw_user_meta_data ->> 'account_type'
      else null
    end,
    nullif(new.raw_user_meta_data ->> 'company_name', ''),
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_profile_created on auth.users;
create trigger on_auth_user_profile_created
after insert on auth.users
for each row execute procedure public.handle_user_profile();

-- Backfill for users created before this trigger existed.
insert into public.user_profiles (id, full_name, account_type, company_name, profile_completed)
select
  u.id,
  nullif(u.raw_user_meta_data ->> 'contact_name', ''),
  case
    when u.raw_user_meta_data ->> 'account_type' in ('advertiser', 'influencer', 'agency')
    then u.raw_user_meta_data ->> 'account_type'
    else null
  end,
  nullif(u.raw_user_meta_data ->> 'company_name', ''),
  false
from auth.users u
on conflict (id) do nothing;

alter table public.user_profiles enable row level security;
alter table public.discovery_posts enable row level security;

drop policy if exists "user_profiles_read_all_authenticated" on public.user_profiles;
create policy "user_profiles_read_all_authenticated"
on public.user_profiles
for select
to authenticated
using (true);

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
on public.user_profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
on public.user_profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "discovery_posts_read_all_authenticated" on public.discovery_posts;
create policy "discovery_posts_read_all_authenticated"
on public.discovery_posts
for select
to authenticated
using (true);

drop policy if exists "discovery_posts_insert_advertiser" on public.discovery_posts;
drop policy if exists "discovery_posts_insert_business" on public.discovery_posts;
create policy "discovery_posts_insert_business"
on public.discovery_posts
for insert
to authenticated
with check (
  auth.uid() = author_id
  and exists (
    select 1
    from public.user_profiles up
    where up.id = auth.uid()
      and up.profile_completed = true
      and up.account_type in ('advertiser', 'influencer', 'agency')
  )
);

drop policy if exists "discovery_posts_update_own" on public.discovery_posts;
create policy "discovery_posts_update_own"
on public.discovery_posts
for update
to authenticated
using (auth.uid() = author_id)
with check (auth.uid() = author_id);

-- ---------------------------------------------------------------------------
-- Offer flow table (advertiser -> influencer)
-- ---------------------------------------------------------------------------

create table if not exists public.campaign_offers (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references public.user_profiles(id) on delete cascade,
  influencer_id uuid not null references public.user_profiles(id) on delete cascade,
  offer_title text not null,
  offer_brief text not null,
  budget numeric(12,2) not null check (budget > 0),
  preferred_platform text,
  campaign_type text,
  campaign_duration text,
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'rejected', 'withdrawn')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_campaign_offers_advertiser_id
  on public.campaign_offers(advertiser_id);
create index if not exists idx_campaign_offers_influencer_id
  on public.campaign_offers(influencer_id);
create index if not exists idx_campaign_offers_created_at
  on public.campaign_offers(created_at desc);

drop trigger if exists set_campaign_offers_updated_at on public.campaign_offers;
create trigger set_campaign_offers_updated_at
before update on public.campaign_offers
for each row execute procedure public.set_updated_at();

alter table public.campaign_offers enable row level security;

drop policy if exists "campaign_offers_read_participants" on public.campaign_offers;
create policy "campaign_offers_read_participants"
on public.campaign_offers
for select
to authenticated
using (auth.uid() = advertiser_id or auth.uid() = influencer_id);

drop policy if exists "campaign_offers_insert_advertiser" on public.campaign_offers;
create policy "campaign_offers_insert_advertiser"
on public.campaign_offers
for insert
to authenticated
with check (
  auth.uid() = advertiser_id
  and exists (
    select 1
    from public.user_profiles up
    where up.id = auth.uid()
      and up.profile_completed = true
      and up.account_type = 'advertiser'
  )
);

drop policy if exists "campaign_offers_update_participants" on public.campaign_offers;
create policy "campaign_offers_update_participants"
on public.campaign_offers
for update
to authenticated
using (auth.uid() = advertiser_id or auth.uid() = influencer_id)
with check (auth.uid() = advertiser_id or auth.uid() = influencer_id);

-- ---------------------------------------------------------------------------
-- Listing flow table (advertiser opens listing, creator applies)
-- ---------------------------------------------------------------------------

create table if not exists public.campaign_listings (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references public.user_profiles(id) on delete cascade,
  title text not null,
  min_followers integer not null default 0 check (min_followers >= 0),
  budget numeric(12,2) not null check (budget > 0),
  platform text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_listing_applications (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.campaign_listings(id) on delete cascade,
  creator_id uuid not null references public.user_profiles(id) on delete cascade,
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'rejected', 'withdrawn')
  ),
  creator_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, creator_id)
);

create index if not exists idx_campaign_listings_advertiser_id
  on public.campaign_listings(advertiser_id);
create index if not exists idx_campaign_listings_status
  on public.campaign_listings(status);
create index if not exists idx_campaign_listing_applications_listing_id
  on public.campaign_listing_applications(listing_id);
create index if not exists idx_campaign_listing_applications_creator_id
  on public.campaign_listing_applications(creator_id);

drop trigger if exists set_campaign_listings_updated_at on public.campaign_listings;
create trigger set_campaign_listings_updated_at
before update on public.campaign_listings
for each row execute procedure public.set_updated_at();

drop trigger if exists set_campaign_listing_applications_updated_at on public.campaign_listing_applications;
create trigger set_campaign_listing_applications_updated_at
before update on public.campaign_listing_applications
for each row execute procedure public.set_updated_at();

alter table public.campaign_listings enable row level security;
alter table public.campaign_listing_applications enable row level security;

drop policy if exists "campaign_listings_read_open_or_own" on public.campaign_listings;
create policy "campaign_listings_read_open_or_own"
on public.campaign_listings
for select
to authenticated
using (status = 'open' or auth.uid() = advertiser_id);

drop policy if exists "campaign_listings_insert_owner" on public.campaign_listings;
create policy "campaign_listings_insert_owner"
on public.campaign_listings
for insert
to authenticated
with check (
  auth.uid() = advertiser_id
  and exists (
    select 1
    from public.user_profiles up
    where up.id = auth.uid()
      and up.profile_completed = true
      and up.account_type in ('advertiser', 'agency')
  )
);

drop policy if exists "campaign_listings_update_owner" on public.campaign_listings;
create policy "campaign_listings_update_owner"
on public.campaign_listings
for update
to authenticated
using (auth.uid() = advertiser_id)
with check (auth.uid() = advertiser_id);

drop policy if exists "campaign_listing_applications_read_participants" on public.campaign_listing_applications;
create policy "campaign_listing_applications_read_participants"
on public.campaign_listing_applications
for select
to authenticated
using (
  auth.uid() = creator_id
  or exists (
    select 1
    from public.campaign_listings cl
    where cl.id = listing_id
      and cl.advertiser_id = auth.uid()
  )
);

drop policy if exists "campaign_listing_applications_insert_creator" on public.campaign_listing_applications;
create policy "campaign_listing_applications_insert_creator"
on public.campaign_listing_applications
for insert
to authenticated
with check (
  auth.uid() = creator_id
  and exists (
    select 1
    from public.user_profiles up
    where up.id = auth.uid()
      and up.profile_completed = true
      and up.account_type = 'influencer'
  )
  and exists (
    select 1
    from public.campaign_listings cl
    where cl.id = listing_id
      and cl.status = 'open'
  )
);

drop policy if exists "campaign_listing_applications_update_participants" on public.campaign_listing_applications;
create policy "campaign_listing_applications_update_participants"
on public.campaign_listing_applications
for update
to authenticated
using (
  auth.uid() = creator_id
  or exists (
    select 1
    from public.campaign_listings cl
    where cl.id = listing_id
      and cl.advertiser_id = auth.uid()
  )
)
with check (
  auth.uid() = creator_id
  or exists (
    select 1
    from public.campaign_listings cl
    where cl.id = listing_id
      and cl.advertiser_id = auth.uid()
  )
);

-- ---------------------------------------------------------------------------
-- Swipe favorites table (liked cards)
-- ---------------------------------------------------------------------------

create table if not exists public.swipe_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  item_id text not null,
  item_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, item_id)
);

alter table public.swipe_favorites
  add column if not exists item_snapshot jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_swipe_favorites_user_id
  on public.swipe_favorites(user_id);
create index if not exists idx_swipe_favorites_created_at
  on public.swipe_favorites(created_at desc);

drop trigger if exists set_swipe_favorites_updated_at on public.swipe_favorites;
create trigger set_swipe_favorites_updated_at
before update on public.swipe_favorites
for each row execute procedure public.set_updated_at();

alter table public.swipe_favorites enable row level security;

drop policy if exists "swipe_favorites_select_own" on public.swipe_favorites;
create policy "swipe_favorites_select_own"
on public.swipe_favorites
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "swipe_favorites_insert_own" on public.swipe_favorites;
create policy "swipe_favorites_insert_own"
on public.swipe_favorites
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "swipe_favorites_update_own" on public.swipe_favorites;
create policy "swipe_favorites_update_own"
on public.swipe_favorites
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "swipe_favorites_delete_own" on public.swipe_favorites;
create policy "swipe_favorites_delete_own"
on public.swipe_favorites
for delete
to authenticated
using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Production hardening checklist
-- ---------------------------------------------------------------------------

-- Performance indexes for common mobile queries.
create index if not exists idx_user_profiles_discovery
  on public.user_profiles(account_type, profile_completed, followers_count desc);
create index if not exists idx_campaign_listings_status_created_at
  on public.campaign_listings(status, created_at desc);
create index if not exists idx_campaign_offers_influencer_status_created_at
  on public.campaign_offers(influencer_id, status, created_at desc);
create index if not exists idx_campaign_offers_advertiser_status_created_at
  on public.campaign_offers(advertiser_id, status, created_at desc);
create index if not exists idx_campaign_listing_applications_creator_status_created_at
  on public.campaign_listing_applications(creator_id, status, created_at desc);
create index if not exists idx_campaign_listing_applications_listing_status_created_at
  on public.campaign_listing_applications(listing_id, status, created_at desc);
create index if not exists idx_discovery_posts_author_created_at
  on public.discovery_posts(author_id, created_at desc);

-- Optional delete policies for lifecycle management.
drop policy if exists "discovery_posts_delete_own" on public.discovery_posts;
create policy "discovery_posts_delete_own"
on public.discovery_posts
for delete
to authenticated
using (auth.uid() = author_id);

drop policy if exists "campaign_listings_delete_owner" on public.campaign_listings;
create policy "campaign_listings_delete_owner"
on public.campaign_listings
for delete
to authenticated
using (auth.uid() = advertiser_id);

drop policy if exists "campaign_listing_applications_delete_participants" on public.campaign_listing_applications;
create policy "campaign_listing_applications_delete_participants"
on public.campaign_listing_applications
for delete
to authenticated
using (
  auth.uid() = creator_id
  or exists (
    select 1
    from public.campaign_listings cl
    where cl.id = listing_id
      and cl.advertiser_id = auth.uid()
  )
);

drop policy if exists "campaign_offers_delete_participants" on public.campaign_offers;
create policy "campaign_offers_delete_participants"
on public.campaign_offers
for delete
to authenticated
using (auth.uid() = advertiser_id or auth.uid() = influencer_id);

-- Storage bucket + policies for discover photo/video uploads.
insert into storage.buckets (id, name, public)
values ('discovery-media', 'discovery-media', true)
on conflict (id) do update
set public = excluded.public;

drop policy if exists "discovery_media_public_read" on storage.objects;
create policy "discovery_media_public_read"
on storage.objects
for select
to public
using (bucket_id = 'discovery-media');

drop policy if exists "discovery_media_auth_insert_own" on storage.objects;
create policy "discovery_media_auth_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'discovery-media'
  and split_part(name, '/', 1) = auth.uid()::text
);

drop policy if exists "discovery_media_auth_update_own" on storage.objects;
create policy "discovery_media_auth_update_own"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'discovery-media'
  and split_part(name, '/', 1) = auth.uid()::text
)
with check (
  bucket_id = 'discovery-media'
  and split_part(name, '/', 1) = auth.uid()::text
);

drop policy if exists "discovery_media_auth_delete_own" on storage.objects;
create policy "discovery_media_auth_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'discovery-media'
  and split_part(name, '/', 1) = auth.uid()::text
);

-- Optional app-side event log table for crash/flow tracking.
create table if not exists public.app_event_logs (
  id bigint generated by default as identity primary key,
  user_id uuid references public.user_profiles(id) on delete set null,
  event_type text not null check (char_length(event_type) <= 80),
  event_source text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_app_event_logs_user_id_created_at
  on public.app_event_logs(user_id, created_at desc);
create index if not exists idx_app_event_logs_event_type_created_at
  on public.app_event_logs(event_type, created_at desc);

alter table public.app_event_logs enable row level security;

drop policy if exists "app_event_logs_select_own" on public.app_event_logs;
create policy "app_event_logs_select_own"
on public.app_event_logs
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "app_event_logs_insert_authenticated" on public.app_event_logs;
create policy "app_event_logs_insert_authenticated"
on public.app_event_logs
for insert
to authenticated
with check (user_id is null or auth.uid() = user_id);
