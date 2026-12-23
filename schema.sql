-- WorldConnect starter database. Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Member' check (char_length(display_name) <= 40),
  country text default '' check (char_length(country) <= 60),
  bio text default '' check (char_length(bio) <= 240),
  role text not null default 'member' check (role in ('member','moderator','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.communities (
  id text primary key,
  name text not null,
  description text not null default '',
  kind text not null default 'Interest'
);
insert into public.communities(id,name,description,kind) values
('global','Global Lounge','Meet people from around the world.','Country'),
('creators','Creator Corner','Share ideas and support creative projects.','Interest'),
('english','English Speakers','Practice and discuss in English.','Language'),
('africa','Africa Connect','Culture, ideas and conversations across Africa.','Country')
on conflict (id) do nothing;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','profile','room_message')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'pending' check (status in ('pending','reviewed','actioned')),
  created_at timestamptz not null default now()
);

-- Create a profile automatically for each new account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name','Member'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.communities enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.room_messages enable row level security;
alter table public.reports enable row level security;

-- Signed-in members can see public community content.
create policy "Profiles visible to signed-in members" on public.profiles for select to authenticated using (true);
create policy "Members create own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "Members update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "Communities visible to signed-in members" on public.communities for select to authenticated using (true);

create policy "Members read posts" on public.posts for select to authenticated using (true);
create policy "Members create own posts" on public.posts for insert to authenticated with check (auth.uid() = author_id);
create policy "Authors delete own posts" on public.posts for delete to authenticated using (auth.uid() = author_id);

create policy "Members read comments" on public.comments for select to authenticated using (true);
create policy "Members create own comments" on public.comments for insert to authenticated with check (auth.uid() = author_id);
create policy "Authors delete own comments" on public.comments for delete to authenticated using (auth.uid() = author_id);

create policy "Members read room messages" on public.room_messages for select to authenticated using (true);
create policy "Members create own room messages" on public.room_messages for insert to authenticated with check (auth.uid() = author_id);

create policy "Members submit reports" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "Members see own reports" on public.reports for select to authenticated using (auth.uid() = reporter_id);

-- Enable realtime updates for posts and room messages.
alter publication supabase_realtime add table public.posts;
alter publication supabase_realtime add table public.room_messages;
