-- One row of app data per Auth user: inventory, disposals, shopping list and
-- meal records live together in `data`. A row's existence also marks the
-- account as initialised, so the one-time import of device data is offered
-- only while the row is missing.
create table public.refood_data (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision integer not null default 1,
  updated_at timestamptz not null default now(),

  primary key (user_id)
);

-- New tables are not exposed to the Data API automatically. Signed-in users
-- may create their row and change only `data`; revision and updated_at move
-- in the database.
grant select, insert (data) on public.refood_data to authenticated;
grant update (data) on public.refood_data to authenticated;
grant select, insert, update, delete on public.refood_data to service_role;

alter table public.refood_data enable row level security;

create policy "Users can view their own data"
on public.refood_data for select
to authenticated
using ( (select auth.uid()) = user_id );

create policy "Users can create their own data"
on public.refood_data for insert
to authenticated
with check ( (select auth.uid()) = user_id );

create policy "Users can update their own data"
on public.refood_data for update
to authenticated
using ( (select auth.uid()) = user_id )
with check ( (select auth.uid()) = user_id );

-- Every update bumps the revision, so a writer that read an older revision can
-- tell it lost the race instead of silently overwriting the other device.
create function public.handle_refood_data_updated()
returns trigger
language plpgsql
security invoker set search_path = ''
as $$
begin
  new.user_id := old.user_id;
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.handle_refood_data_updated() from public, anon, authenticated;

create trigger on_refood_data_updated
  before update on public.refood_data
  for each row execute procedure public.handle_refood_data_updated();
