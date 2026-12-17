-- One profile per Auth user, following Supabase's user-management pattern.
create table public.profiles (
  id uuid not null references auth.users on delete cascade,
  email text,
  display_name text check (char_length(display_name) <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (id)
);

-- New tables are not exposed to the Data API automatically, so grant only
-- what the app needs. Signed-in users may change nothing but display_name.
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
on public.profiles for select
to authenticated
using ( (select auth.uid()) = id );

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using ( (select auth.uid()) = id )
with check ( (select auth.uid()) = id );

-- Create the profile when the Auth user is created. The email is copied once
-- and is not kept in sync afterwards.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- The database, not the app, moves updated_at forward; created_at stays fixed.
create function public.handle_profile_updated()
returns trigger
language plpgsql
security invoker set search_path = ''
as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.handle_profile_updated() from public, anon, authenticated;

create trigger on_profile_updated
  before update on public.profiles
  for each row execute procedure public.handle_profile_updated();
