-- M3: descoberta de horários e criação de agendamentos no servidor.
-- Reservas só podem ser feitas por clientes autenticados (ou pelo admin em testes).

-- A chave anterior por nome não permitia snapshots repetidos com o mesmo nome.
alter table public.appointment_services
  drop constraint appointment_services_pkey;
alter table public.appointment_services
  add column id uuid not null default gen_random_uuid();
alter table public.appointment_services
  add constraint appointment_services_pkey primary key (id);

create function public.list_booking_professionals(p_service_ids uuid[])
returns table (
  professional_id uuid,
  name text,
  photo_url text,
  specialties text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if (auth.uid() is null)
     or coalesce(private.current_app_role(), '') not in ('cliente', 'admin') then
    raise exception using errcode = '28000', message = 'Entre com uma conta Google de cliente para consultar horários.';
  end if;

  if p_service_ids is null or cardinality(p_service_ids) = 0 or cardinality(p_service_ids) > 12 then
    raise exception using errcode = '22023', message = 'Selecione ao menos um serviço.';
  end if;

  select count(distinct requested.service_id)
    into v_count
  from unnest(p_service_ids) as requested(service_id);
  if v_count <> cardinality(p_service_ids) then
    raise exception using errcode = '22023', message = 'A lista de serviços contém itens repetidos.';
  end if;

  if exists (
    select 1
    from unnest(p_service_ids) as requested(service_id)
    left join public.services as s on s.id = requested.service_id and s.active
    where s.id is null
  ) then
    raise exception using errcode = '22023', message = 'Um dos serviços não está mais disponível.';
  end if;

  return query
  select p.id, p.name, p.photo_url, p.specialties
  from public.professionals as p
  join public.professional_services as ps on ps.professional_id = p.id
  where p.active and ps.service_id = any(p_service_ids)
  group by p.id, p.name, p.photo_url, p.specialties
  having count(distinct ps.service_id) = cardinality(p_service_ids)
  order by p.name;
end;
$$;

create function public.available_booking_slots(
  p_service_ids uuid[],
  p_day date,
  p_professional_id uuid default null
)
returns table (
  professional_id uuid,
  starts_at timestamptz,
  duration_minutes integer,
  total_cents integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.shop_settings%rowtype;
  v_prof record;
  v_schedule record;
  v_count integer;
  v_first_minute integer;
  v_last_minute integer;
  v_slot_minute integer;
  v_local_start timestamp without time zone;
  v_local_end timestamp without time zone;
  v_start timestamptz;
  v_end timestamptz;
begin
  if (auth.uid() is null)
     or coalesce(private.current_app_role(), '') not in ('cliente', 'admin') then
    raise exception using errcode = '28000', message = 'Entre com uma conta Google de cliente para consultar horários.';
  end if;

  if p_day is null or p_service_ids is null or cardinality(p_service_ids) = 0 or cardinality(p_service_ids) > 12 then
    raise exception using errcode = '22023', message = 'Informe uma data e ao menos um serviço.';
  end if;

  select count(distinct requested.service_id)
    into v_count
  from unnest(p_service_ids) as requested(service_id);
  if v_count <> cardinality(p_service_ids) then
    raise exception using errcode = '22023', message = 'A lista de serviços contém itens repetidos.';
  end if;

  if exists (
    select 1
    from unnest(p_service_ids) as requested(service_id)
    left join public.services as s on s.id = requested.service_id and s.active
    where s.id is null
  ) then
    raise exception using errcode = '22023', message = 'Um dos serviços não está mais disponível.';
  end if;

  select * into v_settings
  from public.shop_settings
  where id = 1;
  if not found then
    raise exception using errcode = 'P0001', message = 'A agenda da barbearia ainda não foi configurada.';
  end if;

  if p_day < (now() at time zone v_settings.timezone)::date then
    raise exception using errcode = '22023', message = 'Escolha uma data futura.';
  end if;
  if not (extract(dow from p_day)::smallint = any(v_settings.open_days)) then
    return;
  end if;

  for v_prof in
    select p.id,
           sum(coalesce(ps.duration_override_minutes, s.duration_minutes))::integer as duration_minutes,
           sum(coalesce(ps.price_override_cents, s.price_cents))::integer as total_cents
    from public.professionals as p
    join public.professional_services as ps on ps.professional_id = p.id
    join public.services as s on s.id = ps.service_id and s.active
    where p.active
      and (p_professional_id is null or p.id = p_professional_id)
      and ps.service_id = any(p_service_ids)
    group by p.id
    having count(distinct ps.service_id) = cardinality(p_service_ids)
    order by p.id
  loop
    select s.starts_at, s.ends_at, s.break_starts_at, s.break_ends_at
      into v_schedule
    from public.professional_weekly_schedule as s
    where s.professional_id = v_prof.id
      and s.weekday = extract(dow from p_day)::smallint;
    if not found then
      continue;
    end if;

    v_first_minute := floor(extract(epoch from greatest(v_settings.opens_at, v_schedule.starts_at)) / 60)::integer;
    v_last_minute := floor(extract(epoch from least(v_settings.closes_at, v_schedule.ends_at)) / 60)::integer
                     - v_prof.duration_minutes;
    if v_last_minute < v_first_minute then
      continue;
    end if;

    for v_slot_minute in
      select generate_series(v_first_minute, v_last_minute, 15)
    loop
      v_local_start := p_day::timestamp without time zone + make_interval(mins => v_slot_minute);
      v_local_end := v_local_start + make_interval(mins => v_prof.duration_minutes);

      if v_schedule.break_starts_at is not null
         and v_schedule.break_ends_at is not null
         and v_local_start::time < v_schedule.break_ends_at
         and v_local_end::time > v_schedule.break_starts_at then
        continue;
      end if;

      v_start := v_local_start at time zone v_settings.timezone;
      v_end := v_local_end at time zone v_settings.timezone;
      if v_start < now() + make_interval(mins => v_settings.booking_notice_minutes) then
        continue;
      end if;

      if exists (
        select 1 from public.professional_blocks as b
        where b.professional_id = v_prof.id
          and b.starts_at < v_end and b.ends_at > v_start
      ) then
        continue;
      end if;
      if exists (
        select 1 from public.appointments as a
        where a.professional_id = v_prof.id
          and a.status <> 'cancelado'
          and a.starts_at < v_end and a.ends_at > v_start
      ) then
        continue;
      end if;

      professional_id := v_prof.id;
      starts_at := v_start;
      duration_minutes := v_prof.duration_minutes;
      total_cents := v_prof.total_cents;
      return next;
    end loop;
  end loop;
end;
$$;

create function public.create_appointment(
  p_service_ids uuid[],
  p_professional_id uuid,
  p_starts_at timestamptz,
  p_phone text
)
returns table (
  appointment_id uuid,
  protocol text,
  starts_at timestamptz,
  duration_minutes integer,
  total_cents integer,
  professional_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_customer_id uuid;
  v_timezone text;
  v_phone text;
  v_duration integer;
  v_total integer;
  v_appointment_id uuid;
  v_protocol text;
begin
  if v_user_id is null or coalesce(private.current_app_role(), '') not in ('cliente', 'admin') then
    raise exception using errcode = '28000', message = 'Entre com uma conta Google de cliente para confirmar o agendamento.';
  end if;

  if p_professional_id is null or p_starts_at is null or p_service_ids is null
     or cardinality(p_service_ids) = 0 or cardinality(p_service_ids) > 12 then
    raise exception using errcode = '22023', message = 'Revise os serviços, barbeiro e horário escolhidos.';
  end if;

  select c.id into v_customer_id
  from public.customers as c
  where c.auth_user_id = v_user_id;
  if v_customer_id is null then
    raise exception using errcode = 'P0001', message = 'Não encontramos seu cadastro de cliente. Saia e entre novamente com Google.';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if length(v_phone) not in (10, 11) then
    raise exception using errcode = '22023', message = 'Informe um WhatsApp com DDD.';
  end if;
  if exists (
    select 1 from public.customers as c
    where c.phone = v_phone and c.id <> v_customer_id
  ) then
    raise exception using errcode = '23505', message = 'Esse WhatsApp já está vinculado a outra conta.';
  end if;

  update public.customers
  set phone = v_phone, updated_at = now()
  where id = v_customer_id;

  select s.timezone into v_timezone
  from public.shop_settings as s
  where s.id = 1;
  if v_timezone is null then
    raise exception using errcode = 'P0001', message = 'A agenda da barbearia ainda não foi configurada.';
  end if;

  if not exists (
    select 1
    from public.available_booking_slots(
      p_service_ids,
      (p_starts_at at time zone v_timezone)::date,
      p_professional_id
    ) as slot
    where slot.starts_at = p_starts_at
  ) then
    raise exception using errcode = 'P0001', message = 'Esse horário não está mais disponível. Escolha outro.';
  end if;

  select sum(coalesce(ps.duration_override_minutes, s.duration_minutes))::integer,
         sum(coalesce(ps.price_override_cents, s.price_cents))::integer
    into v_duration, v_total
  from unnest(p_service_ids) as requested(service_id)
  join public.services as s on s.id = requested.service_id and s.active
  join public.professional_services as ps
    on ps.service_id = s.id and ps.professional_id = p_professional_id;

  if v_duration is null or v_total is null then
    raise exception using errcode = 'P0001', message = 'Um serviço não está disponível para esse profissional.';
  end if;

  v_protocol := 'NV-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  begin
    insert into public.appointments (
      protocol, customer_id, professional_id, starts_at, duration_minutes, total_cents, status
    ) values (
      v_protocol, v_customer_id, p_professional_id, p_starts_at, v_duration, v_total, 'pendente'
    ) returning id into v_appointment_id;
  exception when exclusion_violation then
    raise exception using errcode = 'P0001', message = 'Esse horário acabou de ser reservado. Escolha outro.';
  end;

  insert into public.appointment_services (
    appointment_id, service_id, service_name, price_cents, duration_minutes
  )
  select v_appointment_id,
         s.id,
         s.name,
         coalesce(ps.price_override_cents, s.price_cents),
         coalesce(ps.duration_override_minutes, s.duration_minutes)
  from unnest(p_service_ids) with ordinality as requested(service_id, position)
  join public.services as s on s.id = requested.service_id and s.active
  join public.professional_services as ps
    on ps.service_id = s.id and ps.professional_id = p_professional_id
  order by requested.position;

  return query
  select v_appointment_id, v_protocol, p_starts_at, v_duration, v_total, p_professional_id;
end;
$$;

revoke all on function public.list_booking_professionals(uuid[]) from public, anon, authenticated;
revoke all on function public.available_booking_slots(uuid[], date, uuid) from public, anon, authenticated;
revoke all on function public.create_appointment(uuid[], uuid, timestamptz, text) from public, anon, authenticated;
grant execute on function public.list_booking_professionals(uuid[]) to authenticated;
grant execute on function public.available_booking_slots(uuid[], date, uuid) to authenticated;
grant execute on function public.create_appointment(uuid[], uuid, timestamptz, text) to authenticated;
