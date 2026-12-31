create table public.service_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  price_cents integer not null check (price_cents > 0),
  items text[] not null default '{}'::text[],
  popular boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_packages enable row level security;
revoke all on public.service_packages from anon, authenticated;
grant select on public.service_packages to anon, authenticated;
grant insert, update, delete on public.service_packages to authenticated;

create policy service_packages_read_active_or_admin on public.service_packages
  for select to anon, authenticated
  using (active or (select private.current_app_role()) = 'admin');

create policy service_packages_insert_admin on public.service_packages
  for insert to authenticated
  with check ((select private.current_app_role()) = 'admin');

create policy service_packages_update_admin on public.service_packages
  for update to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');

create policy service_packages_delete_admin on public.service_packages
  for delete to authenticated
  using ((select private.current_app_role()) = 'admin');
