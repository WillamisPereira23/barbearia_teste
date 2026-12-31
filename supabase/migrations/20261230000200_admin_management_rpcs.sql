-- M4: gravações administrativas consistentes para equipe e agenda.

create function public.admin_save_professional(p_professional jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := coalesce(nullif(p_professional->>'id', '')::uuid, gen_random_uuid());
begin
  if coalesce(private.current_app_role(), '') <> 'admin' then
    raise exception using errcode = '28000', message = 'Apenas administradores podem salvar profissionais.';
  end if;
  if nullif(btrim(p_professional->>'name'), '') is null then
    raise exception using errcode = '22023', message = 'Informe o nome do profissional.';
  end if;

  insert into public.professionals (
    id, name, photo_url, specialties, bio, phone, email, commission_percent, active
  ) values (
    v_id, btrim(p_professional->>'name'), nullif(p_professional->>'photo_url', ''),
    coalesce(p_professional->>'specialties', ''), nullif(p_professional->>'bio', ''),
    nullif(p_professional->>'phone', ''), nullif(p_professional->>'email', ''),
    coalesce((p_professional->>'commission_percent')::numeric, 40),
    coalesce((p_professional->>'active')::boolean, true)
  )
  on conflict (id) do update set
    name = excluded.name, photo_url = excluded.photo_url, specialties = excluded.specialties,
    bio = excluded.bio, phone = excluded.phone, email = excluded.email,
    commission_percent = excluded.commission_percent, active = excluded.active,
    updated_at = now();

  delete from public.professional_services where professional_id = v_id;
  insert into public.professional_services (
    professional_id, service_id, price_override_cents, duration_override_minutes
  )
  select v_id, requested.service_id::uuid,
         nullif(p_professional->'adjustments'->requested.service_id->>'price_cents', '')::integer,
         nullif(p_professional->'adjustments'->requested.service_id->>'duration_minutes', '')::integer
  from jsonb_array_elements_text(coalesce(p_professional->'service_ids', '[]'::jsonb)) as requested(service_id);

  delete from public.professional_weekly_schedule where professional_id = v_id;
  insert into public.professional_weekly_schedule (
    professional_id, weekday, starts_at, ends_at, break_starts_at, break_ends_at
  )
  select v_id, (day.ordinality - 1)::smallint,
         (day.shift->>'start')::time, (day.shift->>'end')::time,
         nullif(day.shift->>'break_start', '')::time,
         nullif(day.shift->>'break_end', '')::time
  from jsonb_array_elements(coalesce(p_professional->'weekly_schedule', '[]'::jsonb)) with ordinality as day(shift, ordinality)
  where day.shift <> 'null'::jsonb;

  delete from public.professional_blocks where professional_id = v_id;
  insert into public.professional_blocks (professional_id, starts_at, ends_at, reason)
  select v_id, (work_block.value->>'starts_at')::timestamptz,
         (work_block.value->>'ends_at')::timestamptz, coalesce(work_block.value->>'reason', '')
  from jsonb_array_elements(coalesce(p_professional->'blocks', '[]'::jsonb)) as work_block(value);

  return v_id;
end;
$$;

create function public.admin_upsert_appointment(
  p_appointment_id uuid,
  p_customer_id uuid,
  p_professional_id uuid,
  p_service_ids uuid[],
  p_starts_at timestamptz,
  p_status text,
  p_payment_method text
)
returns table (
  appointment_id uuid,
  protocol text,
  duration_minutes integer,
  total_cents integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_protocol text;
  v_customer_exists boolean;
  v_professionals_percent numeric;
  v_duration integer;
  v_total integer;
  v_old_reward jsonb;
  v_commission_percent numeric;
  v_commission_base integer;
  v_commission_on_free boolean;
  v_existing boolean := false;
  v_count integer;
begin
  if coalesce(private.current_app_role(), '') <> 'admin' then
    raise exception using errcode = '28000', message = 'Apenas administradores podem alterar agendamentos.';
  end if;
  if p_customer_id is null or p_professional_id is null or p_starts_at is null
     or p_service_ids is null or cardinality(p_service_ids) = 0 or cardinality(p_service_ids) > 12 then
    raise exception using errcode = '22023', message = 'Revise cliente, profissional, serviços e horário.';
  end if;

  select exists(select 1 from public.customers c where c.id = p_customer_id) into v_customer_exists;
  if not v_customer_exists then
    raise exception using errcode = '22023', message = 'Cliente não encontrado.';
  end if;
  select p.commission_percent into v_professionals_percent
  from public.professionals p where p.id = p_professional_id and (p.active or p_appointment_id is not null);
  if not found then
    raise exception using errcode = '22023', message = 'Profissional não encontrado ou inativo.';
  end if;

  select count(distinct requested.service_id) into v_count
  from unnest(p_service_ids) as requested(service_id);
  if v_count <> cardinality(p_service_ids) then
    raise exception using errcode = '22023', message = 'A lista contém serviços repetidos.';
  end if;
  if exists (
    select 1 from unnest(p_service_ids) as requested(service_id)
    left join public.services s on s.id = requested.service_id and (s.active or p_appointment_id is not null)
    left join public.professional_services ps on ps.service_id = s.id and ps.professional_id = p_professional_id
    where s.id is null or ps.service_id is null
  ) then
    raise exception using errcode = '22023', message = 'O profissional não realiza um dos serviços selecionados.';
  end if;

  select sum(coalesce(ps.duration_override_minutes, s.duration_minutes))::integer,
         sum(coalesce(ps.price_override_cents, s.price_cents))::integer
    into v_duration, v_total
  from unnest(p_service_ids) as requested(service_id)
  join public.services s on s.id = requested.service_id and (s.active or p_appointment_id is not null)
  join public.professional_services ps on ps.service_id = s.id and ps.professional_id = p_professional_id;

  if p_status <> 'cancelado' and exists (
    select 1 from public.professional_blocks b
    where b.professional_id = p_professional_id
      and b.starts_at < p_starts_at + make_interval(mins => v_duration)
      and b.ends_at > p_starts_at
  ) then
    raise exception using errcode = 'P0001', message = 'O profissional está bloqueado nesse período.';
  end if;

  select ss.commission_on_free into v_commission_on_free
  from public.shop_settings ss where ss.id = 1;
  if p_appointment_id is not null then
    select a.protocol, a.reward_redemption into v_protocol, v_old_reward
    from public.appointments a where a.id = p_appointment_id for update;
    if not found then
      raise exception using errcode = '22023', message = 'Agendamento não encontrado.';
    end if;
    v_existing := true;
  else
    v_protocol := 'NV-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  end if;

  if p_status = 'concluido' then
    v_commission_percent := v_professionals_percent;
    v_commission_base := v_total + case
      when coalesce(v_commission_on_free, false) and v_old_reward->>'tipo' = 'cortes'
        then coalesce((v_old_reward->>'desconto')::integer, 0)
      else 0 end;
  end if;

  if v_existing then
    update public.appointments a set
      customer_id = p_customer_id, professional_id = p_professional_id,
      starts_at = p_starts_at, duration_minutes = v_duration, total_cents = v_total,
      status = p_status, payment_method = nullif(p_payment_method, ''),
      commission_percent = v_commission_percent, commission_base_cents = v_commission_base,
      updated_at = now()
    where a.id = p_appointment_id;
    v_id := p_appointment_id;
  else
    insert into public.appointments (
      protocol, customer_id, professional_id, starts_at, duration_minutes, total_cents,
      status, payment_method, commission_percent, commission_base_cents
    ) values (
      v_protocol, p_customer_id, p_professional_id, p_starts_at, v_duration, v_total,
      p_status, nullif(p_payment_method, ''), v_commission_percent, v_commission_base
    ) returning id into v_id;
  end if;

  delete from public.appointment_services where appointment_services.appointment_id = v_id;
  insert into public.appointment_services (
    appointment_id, service_id, service_name, price_cents, duration_minutes
  )
  select v_id, s.id, s.name,
         coalesce(ps.price_override_cents, s.price_cents),
         coalesce(ps.duration_override_minutes, s.duration_minutes)
  from unnest(p_service_ids) with ordinality as requested(service_id, position)
  join public.services s on s.id = requested.service_id
  join public.professional_services ps on ps.service_id = s.id and ps.professional_id = p_professional_id
  order by requested.position;

  return query select v_id, v_protocol, v_duration, v_total;
exception when exclusion_violation then
  raise exception using errcode = 'P0001', message = 'O profissional já tem um atendimento nesse horário.';
end;
$$;

revoke all on function public.admin_save_professional(jsonb) from public, anon, authenticated;
revoke all on function public.admin_upsert_appointment(uuid, uuid, uuid, uuid[], timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.admin_save_professional(jsonb) to authenticated;
grant execute on function public.admin_upsert_appointment(uuid, uuid, uuid, uuid[], timestamptz, text, text) to authenticated;
