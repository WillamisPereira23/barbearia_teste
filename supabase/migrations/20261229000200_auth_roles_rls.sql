-- M2: associa identidades do Supabase Auth aos perfis da barbearia e define RLS.
-- Novos usuários entram como clientes. Barbeiro/admin só são atribuídos por SQL confiável.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;

alter table public.customers
  alter column phone drop not null,
  add column email text,
  add column auth_user_id uuid unique references auth.users(id) on delete set null;

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'cliente' check (role in ('cliente', 'barbeiro', 'admin')),
  professional_id uuid unique references public.professionals(id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((role = 'barbeiro') = (professional_id is not null))
);
alter table public.user_roles enable row level security;

create index appointments_customer_professional_idx on public.appointments (customer_id, professional_id);

create function private.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select ur.role
  from public.user_roles as ur
  where ur.user_id = (select auth.uid())
$$;

create function private.current_professional_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ur.professional_id
  from public.user_roles as ur
  where ur.user_id = (select auth.uid())
    and ur.role = 'barbeiro'
$$;

create function private.is_current_customer(customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.customers as c
    where c.id = customer_id
      and c.auth_user_id = (select auth.uid())
  )
$$;

revoke all on function private.current_app_role() from public;
revoke all on function private.current_professional_id() from public;
revoke all on function private.is_current_customer(uuid) from public;
grant execute on function private.current_app_role() to anon, authenticated;
grant execute on function private.current_professional_id() to anon, authenticated;
grant execute on function private.is_current_customer(uuid) to authenticated;

create function public.create_customer_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_name text;
begin
  customer_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.email), ''),
    'Cliente'
  );

  insert into public.user_roles (user_id, role)
  values (new.id, 'cliente')
  on conflict (user_id) do nothing;

  insert into public.customers (name, email, auth_user_id)
  values (customer_name, new.email, new.id)
  on conflict (auth_user_id) do update
    set email = excluded.email;

  return new;
end;
$$;

revoke all on function public.create_customer_for_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created_create_customer
  after insert on auth.users
  for each row execute function public.create_customer_for_auth_user();

-- Também associa como clientes contas que já existiam antes da instalação do trigger.
insert into public.user_roles (user_id, role)
select u.id, 'cliente'
from auth.users as u
on conflict (user_id) do nothing;

insert into public.customers (name, email, auth_user_id)
select coalesce(
         nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
         nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
         nullif(btrim(u.email), ''),
         'Cliente'
       ),
       u.email,
       u.id
from auth.users as u
on conflict (auth_user_id) do nothing;

-- As tabelas continuam fechadas para anon por padrão; somente o catálogo é público.
revoke all on public.shop_settings, public.services, public.professionals,
  public.professional_services, public.professional_weekly_schedule,
  public.professional_blocks, public.customers, public.appointments,
  public.appointment_services, public.user_roles from anon, authenticated;

grant select on public.shop_settings, public.services, public.professionals,
  public.professional_services, public.professional_weekly_schedule to anon, authenticated;
grant update on public.shop_settings to authenticated;
grant insert, update, delete on public.services, public.professionals,
  public.professional_services, public.professional_weekly_schedule,
  public.professional_blocks to authenticated;
grant select, insert, delete on public.customers to authenticated;
grant select on public.professional_blocks, public.appointments,
  public.appointment_services, public.user_roles to authenticated;
grant update (name, phone, birth_date, notes) on public.customers to authenticated;

-- Public reads are limited to active catalog entries; admins can see inactive entries.
create policy services_read_catalog on public.services
  for select to anon, authenticated
  using (active or (select private.current_app_role()) = 'admin');

create policy professionals_read_active_or_assigned on public.professionals
  for select to anon, authenticated
  using (
    active
    or (select private.current_app_role()) = 'admin'
    or (
      (select private.current_app_role()) = 'barbeiro'
      and id = (select private.current_professional_id())
    )
  );

create policy professional_services_read_catalog on public.professional_services
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.professionals as p
      where p.id = professional_id and p.active
    )
    or (select private.current_app_role()) = 'admin'
    or (
      (select private.current_app_role()) = 'barbeiro'
      and professional_id = (select private.current_professional_id())
    )
  );

create policy professional_weekly_schedule_read_catalog on public.professional_weekly_schedule
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.professionals as p
      where p.id = professional_id and p.active
    )
    or (select private.current_app_role()) = 'admin'
    or (
      (select private.current_app_role()) = 'barbeiro'
      and professional_id = (select private.current_professional_id())
    )
  );

create policy shop_settings_read_public on public.shop_settings
  for select to anon, authenticated using (true);

-- Somente administradores alteram configurações, equipe, catálogo e bloqueios.
create policy shop_settings_update_admin on public.shop_settings
  for update to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');

create policy services_insert_admin on public.services
  for insert to authenticated
  with check ((select private.current_app_role()) = 'admin');
create policy services_update_admin on public.services
  for update to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');
create policy services_delete_admin on public.services
  for delete to authenticated
  using ((select private.current_app_role()) = 'admin');

create policy professionals_insert_admin on public.professionals
  for insert to authenticated
  with check ((select private.current_app_role()) = 'admin');
create policy professionals_update_admin on public.professionals
  for update to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');
create policy professionals_delete_admin on public.professionals
  for delete to authenticated
  using ((select private.current_app_role()) = 'admin');

create policy professional_services_manage_admin on public.professional_services
  for all to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');
create policy professional_weekly_schedule_manage_admin on public.professional_weekly_schedule
  for all to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');
create policy professional_blocks_read_staff on public.professional_blocks
  for select to authenticated
  using (
    (select private.current_app_role()) = 'admin'
    or (
      (select private.current_app_role()) = 'barbeiro'
      and professional_id = (select private.current_professional_id())
    )
  );
create policy professional_blocks_manage_admin on public.professional_blocks
  for all to authenticated
  using ((select private.current_app_role()) = 'admin')
  with check ((select private.current_app_role()) = 'admin');

-- Clientes veem seus dados; barbeiros veem apenas clientes com agendamento próprio.
create policy customers_read_own_or_staff on public.customers
  for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or (select private.current_app_role()) = 'admin'
    or (
      (select private.current_app_role()) = 'barbeiro'
      and exists (
        select 1 from public.appointments as a
        where a.customer_id = customers.id
          and a.professional_id = (select private.current_professional_id())
      )
    )
  );

create policy customers_insert_admin on public.customers
  for insert to authenticated
  with check ((select private.current_app_role()) = 'admin');
create policy customers_update_own_or_admin on public.customers
  for update to authenticated
  using (
    auth_user_id = (select auth.uid())
    or (select private.current_app_role()) = 'admin'
  )
  with check (
    auth_user_id = (select auth.uid())
    or (select private.current_app_role()) = 'admin'
  );
create policy customers_delete_admin on public.customers
  for delete to authenticated
  using ((select private.current_app_role()) = 'admin');

-- Agendamento e serviços relacionados são somente leitura até a validação do M3.
create policy appointments_read_own_or_staff on public.appointments
  for select to authenticated
  using (
    (select private.is_current_customer(customer_id))
    or (select private.current_app_role()) = 'admin'
    or (
      (select private.current_app_role()) = 'barbeiro'
      and professional_id = (select private.current_professional_id())
    )
  );

create policy appointment_services_read_parent on public.appointment_services
  for select to authenticated
  using (
    exists (
      select 1 from public.appointments as a
      where a.id = appointment_id
    )
  );

-- A própria pessoa pode consultar o vínculo, mas nenhum usuário altera seus papéis via API.
create policy user_roles_read_self_or_admin on public.user_roles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.current_app_role()) = 'admin'
  );
