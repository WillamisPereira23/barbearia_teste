-- Restringe contatos e comissÃ£o de profissionais ao papel apropriado.

revoke select on public.professionals from anon, authenticated;
grant select (id, name, photo_url, specialties, active)
  on public.professionals to anon, authenticated;

create function public.admin_list_professionals()
returns table (
  id uuid,
  name text,
  photo_url text,
  specialties text,
  bio text,
  phone text,
  email text,
  commission_percent numeric,
  active boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(private.current_app_role(), '') <> 'admin' then
    raise exception using errcode = '28000', message = 'Apenas administradores podem consultar dados privados da equipe.';
  end if;

  return query
  select p.id, p.name, p.photo_url, p.specialties, p.bio, p.phone,
         p.email, p.commission_percent, p.active
  from public.professionals p
  order by p.name;
end;
$$;

create function public.barber_own_commission()
returns table (
  professional_id uuid,
  commission_percent numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(private.current_app_role(), '') <> 'barbeiro' then
    raise exception using errcode = '28000', message = 'Apenas barbeiros podem consultar a prÃ³pria comissÃ£o.';
  end if;

  return query
  select p.id, p.commission_percent
  from public.professionals p
  where p.id = (select private.current_professional_id());
end;
$$;

revoke all on function public.admin_list_professionals() from public, anon, authenticated;
revoke all on function public.barber_own_commission() from public, anon, authenticated;
grant execute on function public.admin_list_professionals() to authenticated;
grant execute on function public.barber_own_commission() to authenticated;
