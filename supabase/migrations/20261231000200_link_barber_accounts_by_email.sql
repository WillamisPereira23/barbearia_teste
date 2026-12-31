-- Link active professional accounts to Google users by their saved email.

create or replace function private.link_barber_user(p_user_id uuid, p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  matched_professional_id uuid;
begin
  if nullif(btrim(p_email), '') is null then
    return false;
  end if;

  select min(p.id::text)::uuid into matched_professional_id
  from public.professionals as p
  where p.active
    and nullif(btrim(p.email), '') is not null
    and lower(btrim(p.email)) = lower(btrim(p_email))
  having count(*) = 1;

  if matched_professional_id is null then
    return false;
  end if;

  begin
    insert into public.user_roles (user_id, role, professional_id)
    values (p_user_id, 'barbeiro', matched_professional_id)
    on conflict (user_id) do update
      set role = 'barbeiro', professional_id = excluded.professional_id
      where public.user_roles.role = 'cliente'
        and public.user_roles.professional_id is null;
  exception when unique_violation then
    return false;
  end;

  return exists (
    select 1 from public.user_roles as ur
    where ur.user_id = p_user_id
      and ur.role = 'barbeiro'
      and ur.professional_id = matched_professional_id
  );
end;
$$;

revoke all on function private.link_barber_user(uuid, text) from public, anon, authenticated;

create or replace function public.create_customer_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_name text;
  linked_as_barber boolean;
begin
  customer_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.email), ''),
    'Cliente'
  );

  linked_as_barber := private.link_barber_user(new.id, new.email);
  if not linked_as_barber then
    insert into public.user_roles (user_id, role)
    values (new.id, 'cliente')
    on conflict (user_id) do nothing;
  end if;

  insert into public.customers (name, email, auth_user_id)
  values (customer_name, new.email, new.id)
  on conflict (auth_user_id) do update
    set email = excluded.email;

  return new;
end;
$$;

create function private.link_barber_after_professional_save()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_user record;
begin
  if new.active and nullif(btrim(new.email), '') is not null then
    for linked_user in
      select u.id, u.email
      from auth.users as u
      where lower(btrim(u.email)) = lower(btrim(new.email))
    loop
      perform private.link_barber_user(linked_user.id, linked_user.email);
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function private.link_barber_after_professional_save() from public, anon, authenticated;
create trigger link_barber_after_professional_save
  after insert or update of email, active on public.professionals
  for each row execute function private.link_barber_after_professional_save();

-- Repair accounts that signed in before their professional profile was saved.
with unique_matches as (
  select lower(btrim(p.email)) as normalized_email,
         min(p.id::text)::uuid as professional_id
  from public.professionals as p
  where p.active and nullif(btrim(p.email), '') is not null
  group by lower(btrim(p.email))
  having count(*) = 1
), eligible_links as (
  select ur.user_id, m.professional_id
  from auth.users as u
  join unique_matches as m
    on lower(btrim(u.email)) = m.normalized_email
  join public.user_roles as ur on ur.user_id = u.id
  where ur.role = 'cliente'
    and ur.professional_id is null
    and not exists (
      select 1 from public.user_roles as other_ur
      where other_ur.professional_id = m.professional_id
        and other_ur.user_id <> ur.user_id
    )
)
update public.user_roles as ur
set role = 'barbeiro', professional_id = eligible.professional_id
from eligible_links as eligible
where ur.user_id = eligible.user_id;
