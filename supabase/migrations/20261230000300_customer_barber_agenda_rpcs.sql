-- M5: leitura real dos painéis cliente/barbeiro e alterações autorizadas pelo servidor.

create function public.customer_update_appointment(
  p_appointment_id uuid,
  p_new_starts_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_customer_id uuid;
  v_appointment public.appointments%rowtype;
  v_settings public.shop_settings%rowtype;
  v_service_ids uuid[];
  v_available boolean;
begin
  if v_user_id is null or coalesce(private.current_app_role(), '') <> 'cliente' then
    raise exception using errcode = '28000', message = 'Entre com a conta Google do cliente para alterar o agendamento.';
  end if;

  select c.id into v_customer_id
  from public.customers c where c.auth_user_id = v_user_id;
  if v_customer_id is null then
    raise exception using errcode = 'P0001', message = 'Cadastro de cliente não encontrado.';
  end if;

  select a.* into v_appointment
  from public.appointments a
  where a.id = p_appointment_id and a.customer_id = v_customer_id
  for update;
  if not found then
    raise exception using errcode = '22023', message = 'Agendamento não encontrado.';
  end if;
  if v_appointment.status not in ('pendente', 'confirmado') then
    raise exception using errcode = 'P0001', message = 'Este agendamento não pode mais ser alterado.';
  end if;

  select * into v_settings from public.shop_settings where id = 1;
  if not found then
    raise exception using errcode = 'P0001', message = 'A agenda da barbearia ainda não foi configurada.';
  end if;
  if v_appointment.starts_at < now() + make_interval(mins => v_settings.cancellation_notice_minutes) then
    raise exception using errcode = 'P0001', message = 'O limite para cancelar ou reagendar este horário já passou.';
  end if;

  if p_new_starts_at is null then
    update public.appointments set status = 'cancelado', updated_at = now()
    where id = p_appointment_id;
    return;
  end if;

  select array_agg(aps.service_id order by aps.service_name)
    into v_service_ids
  from public.appointment_services aps
  where aps.appointment_id = p_appointment_id and aps.service_id is not null;
  if coalesce(cardinality(v_service_ids), 0) = 0 then
    raise exception using errcode = 'P0001', message = 'Os serviços deste agendamento não estão mais disponíveis para reagendamento.';
  end if;

  -- Oculta o próprio horário durante a validação; qualquer erro reverte esta alteração.
  update public.appointments set status = 'cancelado', updated_at = now()
  where id = p_appointment_id;

  select exists (
    select 1 from public.available_booking_slots(
      v_service_ids,
      (p_new_starts_at at time zone v_settings.timezone)::date,
      v_appointment.professional_id
    ) slot where slot.starts_at = p_new_starts_at
  ) into v_available;
  if not v_available then
    raise exception using errcode = 'P0001', message = 'Esse horário não está mais disponível. Escolha outro.';
  end if;

  update public.appointments set
    starts_at = p_new_starts_at, status = 'pendente', updated_at = now()
  where id = p_appointment_id;
end;
$$;

create function public.barber_update_appointment_status(
  p_appointment_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_professional_id uuid;
  v_appointment public.appointments%rowtype;
  v_professional_percent numeric;
  v_commission_on_free boolean;
  v_commission_base integer;
  v_arrived boolean;
  v_allowed boolean := false;
begin
  if v_user_id is null or coalesce(private.current_app_role(), '') <> 'barbeiro' then
    raise exception using errcode = '28000', message = 'Entre com a conta do barbeiro para alterar o atendimento.';
  end if;
  select ur.professional_id into v_professional_id
  from public.user_roles ur where ur.user_id = v_user_id and ur.role = 'barbeiro';
  if v_professional_id is null then
    raise exception using errcode = '28000', message = 'Esta conta não está vinculada a um profissional.';
  end if;

  select a.* into v_appointment
  from public.appointments a
  where a.id = p_appointment_id and a.professional_id = v_professional_id
  for update;
  if not found then
    raise exception using errcode = '22023', message = 'Agendamento não encontrado na sua agenda.';
  end if;

  select (v_appointment.starts_at at time zone ss.timezone)::date
           <= (now() at time zone ss.timezone)::date
    into v_arrived
  from public.shop_settings ss where ss.id = 1;

  v_allowed := (v_appointment.status = 'pendente' and p_status = 'confirmado')
    or (v_appointment.status = 'confirmado' and p_status = 'em_atendimento' and coalesce(v_arrived, false))
    or (v_appointment.status = 'confirmado' and p_status = 'concluido' and coalesce(v_arrived, false))
    or (v_appointment.status = 'confirmado' and p_status = 'nao_compareceu' and v_appointment.starts_at <= now())
    or (v_appointment.status = 'em_atendimento' and p_status = 'concluido' and coalesce(v_arrived, false))
    or (v_appointment.status in ('concluido', 'nao_compareceu') and p_status = 'confirmado');
  if not coalesce(v_allowed, false) then
    raise exception using errcode = '22023', message = 'Essa mudança de status não está disponível para o atendimento.';
  end if;

  if p_status = 'concluido' then
    select p.commission_percent into v_professional_percent
    from public.professionals p where p.id = v_professional_id;
    select ss.commission_on_free into v_commission_on_free
    from public.shop_settings ss where ss.id = 1;
    v_commission_base := v_appointment.total_cents + case
      when coalesce(v_commission_on_free, false) and v_appointment.reward_redemption->>'tipo' = 'cortes'
        then coalesce((v_appointment.reward_redemption->>'desconto')::integer, 0)
      else 0 end;
  end if;

  update public.appointments set
    status = p_status,
    commission_percent = case when p_status = 'concluido' then v_professional_percent else null end,
    commission_base_cents = case when p_status = 'concluido' then v_commission_base else null end,
    updated_at = now()
  where id = p_appointment_id;
end;
$$;

revoke all on function public.customer_update_appointment(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.barber_update_appointment_status(uuid, text) from public, anon, authenticated;
grant execute on function public.customer_update_appointment(uuid, timestamptz) to authenticated;
grant execute on function public.barber_update_appointment_status(uuid, text) to authenticated;
