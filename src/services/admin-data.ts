import { supabase } from '../lib/supabase';
import type { Agendamento, Banco, Cliente, Config, PacotePopular, Profissional, Regra, Servico, Turno } from '../types';

function clienteSupabase() {
  if (!supabase) throw new Error('Supabase não está configurado.');
  return supabase;
}

export async function carregarBancoDoSupabase():Promise<Banco> {
  const client = clienteSupabase();
  const { data:authData, error:erroAuth } = await client.auth.getUser();
  if (erroAuth) throw erroAuth;
  let role:string|null = null;
  if (authData.user) {
    const { data:vinculo, error:erroVinculo } = await client.from('user_roles')
      .select('role').eq('user_id', authData.user.id).maybeSingle();
    if (erroVinculo) throw erroVinculo;
    role = vinculo?.role ?? null;
  }
  const profissionaisQuery = role === 'admin'
    ? client.rpc('admin_list_professionals')
    : client.from('professionals').select('id, name, photo_url, specialties, active').order('name');
  const comissaoBarbeiroQuery = role === 'barbeiro'
    ? client.rpc('barber_own_commission')
    : Promise.resolve({ data:[], error:null });
  const [settings, services, professionals, comissoesBarbeiro, assignments, schedules, blocks, customers, appointments, appointmentServices, packages] = await Promise.all([
    client.from('shop_settings').select('*').eq('id', 1).single(),
    client.from('services').select('*').order('name'),
    profissionaisQuery,
    comissaoBarbeiroQuery,
    client.from('professional_services').select('*'),
    client.from('professional_weekly_schedule').select('*'),
    client.from('professional_blocks').select('*'),
    client.from('customers').select('*').order('name'),
    client.from('appointments').select('*').order('starts_at', { ascending:false }),
    client.from('appointment_services').select('*'),
    client.from('service_packages').select('*').order('sort_order').order('created_at'),
  ]);
  for (const result of [settings, services, professionals, comissoesBarbeiro, assignments, schedules, blocks, customers, appointments, appointmentServices, packages]) {
    if (result.error) throw result.error;
  }

  const setting:any = settings.data;
  const servicos:Servico[] = (services.data ?? []).map((s:any) => ({
    id:s.id, nome:s.name, categoria:s.category, preco:s.price_cents,
    duracao:s.duration_minutes, ativo:s.active,
  }));
  const servicosPorProfissional = new Map<string, string[]>();
  const ajustesPorProfissional = new Map<string, Record<string,{ preco?:number; duracao?:number }>>();
  for (const assignment of assignments.data ?? []) {
    const ids = servicosPorProfissional.get(assignment.professional_id) ?? [];
    ids.push(assignment.service_id);
    servicosPorProfissional.set(assignment.professional_id, ids);
    const ajustes = ajustesPorProfissional.get(assignment.professional_id) ?? {};
    if (assignment.price_override_cents != null || assignment.duration_override_minutes != null) {
      ajustes[assignment.service_id] = {
        preco:assignment.price_override_cents ?? undefined,
        duracao:assignment.duration_override_minutes ?? undefined,
      };
    }
    ajustesPorProfissional.set(assignment.professional_id, ajustes);
  }

  const escalas = new Map<string,(Turno|null)[]>();
  for (const row of schedules.data ?? []) {
    const semana = escalas.get(row.professional_id) ?? Array<Turno|null>(7).fill(null);
    semana[row.weekday] = {
      inicio:String(row.starts_at).slice(0,5), fim:String(row.ends_at).slice(0,5),
      pausaIni:row.break_starts_at ? String(row.break_starts_at).slice(0,5) : '',
      pausaFim:row.break_ends_at ? String(row.break_ends_at).slice(0,5) : '',
    };
    escalas.set(row.professional_id, semana);
  }
  const bloqueios = new Map<string,{ id:string; inicio:string; fim:string; motivo:string }[]>();
  for (const row of blocks.data ?? []) {
    const lista = bloqueios.get(row.professional_id) ?? [];
    lista.push({ id:row.id, inicio:row.starts_at, fim:row.ends_at, motivo:row.reason });
    bloqueios.set(row.professional_id, lista);
  }
  const comissoes = new Map<string,number>((comissoesBarbeiro.data ?? []).map((p:any) => [p.professional_id, Number(p.commission_percent)]));
  const equipe:Profissional[] = (professionals.data ?? []).map((p:any) => {
    const semana = escalas.get(p.id) ?? Array<Turno|null>(7).fill(null);
    const turnoBase = semana.find((turno):turno is Turno => !!turno) ?? { inicio:String(setting.opens_at).slice(0,5), fim:String(setting.closes_at).slice(0,5), pausaIni:'', pausaFim:'' };
    return {
      id:p.id, nome:p.name, foto:p.photo_url ?? '', especialidades:p.specialties ?? '',
      bio:p.bio ?? '', telefone:p.phone ?? '', email:p.email ?? '',
      comissao:Number(p.commission_percent ?? comissoes.get(p.id) ?? 0), ativo:p.active,
      servicos:servicosPorProfissional.get(p.id) ?? [], ajustes:ajustesPorProfissional.get(p.id) ?? {}, semana,
      bloqueios:bloqueios.get(p.id) ?? [],
      jornada:{ dias:semana.flatMap((turno,index) => turno ? [index] : []), inicio:turnoBase.inicio, fim:turnoBase.fim, pausa:[turnoBase.pausaIni,turnoBase.pausaFim] },
    };
  });
  const clientes:Cliente[] = (customers.data ?? []).map((c:any) => ({
    id:c.id, nome:c.name, telefone:c.phone ?? '', nascimento:c.birth_date ?? '', observacoes:c.notes ?? '',
  }));
  const servicosPorAgendamento = new Map<string,{ id:string|null; nome:string }[]>();
  for (const row of appointmentServices.data ?? []) {
    const snapshot = servicosPorAgendamento.get(row.appointment_id) ?? [];
    snapshot.push({ id:row.service_id, nome:row.service_name });
    servicosPorAgendamento.set(row.appointment_id, snapshot);
  }
  const agendamentos:Agendamento[] = (appointments.data ?? []).map((a:any) => ({
    id:a.id, protocolo:a.protocol, clienteId:a.customer_id, profissionalId:a.professional_id,
    servicoIds:(servicosPorAgendamento.get(a.id) ?? []).flatMap(item => item.id ? [item.id] : []),
    servicosSnapshot:servicosPorAgendamento.get(a.id) ?? [], inicio:a.starts_at,
    duracao:a.duration_minutes, total:a.total_cents, status:a.status,
    comissaoPct:a.commission_percent == null ? undefined : Number(a.commission_percent),
    comissaoBase:a.commission_base_cents ?? undefined, pagamento:a.payment_method ?? undefined,
    resgate:a.reward_redemption ?? undefined,
  }));
  const config:Config = {
    nome:setting.name, logo:setting.logo_url ?? '', endereco:setting.address ?? '', cidade:setting.city ?? '',
    whatsapp:setting.whatsapp ?? '', abre:String(setting.opens_at).slice(0,5), fecha:String(setting.closes_at).slice(0,5),
    dias:setting.open_days ?? [], agendarMin:setting.booking_notice_minutes, cancelarMin:setting.cancellation_notice_minutes,
  };
  const fidelidade:Regra = {
    tipo:setting.loyalty_type, meta:setting.loyalty_goal, valor:setting.loyalty_value_cents,
  };
  const pacotes:PacotePopular[] = (packages.data ?? []).map((p:any) => ({
    id:p.id, nome:p.name, preco:p.price_cents, itens:p.items ?? [], popular:p.popular,
    ativo:p.active, ordem:p.sort_order,
  }));
  return {
    config, comissaoNoGratis:setting.commission_on_free, fidelidade,
    servicos, pacotes, profissionais:equipe, clientes, agendamentos,
  };
}

export async function salvarPacoteNoSupabase(pacote:PacotePopular):Promise<Banco> {
  const { error } = await clienteSupabase().from('service_packages').upsert({
    id:pacote.id, name:pacote.nome.trim(), price_cents:pacote.preco,
    items:pacote.itens.map(item => item.trim()).filter(Boolean), popular:pacote.popular,
    active:pacote.ativo, sort_order:pacote.ordem, updated_at:new Date().toISOString(),
  });
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function excluirPacoteNoSupabase(id:string):Promise<Banco> {
  const { error } = await clienteSupabase().from('service_packages').delete().eq('id', id);
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function salvarServicoNoSupabase(servico:Servico):Promise<Banco> {
  const { error } = await clienteSupabase().from('services').upsert({
    id:servico.id, name:servico.nome.trim(), category:servico.categoria,
    price_cents:servico.preco, duration_minutes:servico.duracao, active:servico.ativo,
  });
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function excluirServicoNoSupabase(id:string):Promise<{ banco:Banco; usado:boolean }> {
  const client = clienteSupabase();
  const { data:uso, error:erroUso } = await client.from('appointment_services').select('appointment_id').eq('service_id', id).limit(1);
  if (erroUso) throw erroUso;
  const usado = !!uso?.length;
  if (usado) {
    const { error } = await client.from('services').update({ active:false }).eq('id', id);
    if (error) throw error;
  } else {
    const { error:erroEquipe } = await client.from('professional_services').delete().eq('service_id', id);
    if (erroEquipe) throw erroEquipe;
    const { error } = await client.from('services').delete().eq('id', id);
    if (error) throw error;
  }
  return { banco:await carregarBancoDoSupabase(), usado };
}

export async function salvarClienteNoSupabase(cliente:Cliente):Promise<Banco> {
  const telefone = cliente.telefone.replace(/\D/g, '');
  if (!cliente.nome.trim() || telefone.length < 10) throw new Error('Informe nome e telefone com DDD.');
  const client = clienteSupabase();
  const { data:existente, error:erroBusca } = await client.from('customers').select('id').eq('id', cliente.id).maybeSingle();
  if (erroBusca) throw erroBusca;
  const query = existente
    ? client.from('customers').update({ name:cliente.nome.trim(), phone:telefone, birth_date:cliente.nascimento || null, notes:cliente.observacoes }).eq('id', cliente.id)
    : client.from('customers').insert({ id:cliente.id, name:cliente.nome.trim(), phone:telefone, birth_date:cliente.nascimento || null, notes:cliente.observacoes });
  const { error } = await query;
  if (error?.code === '23505') throw new Error('Já existe um cliente com esse telefone.');
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function salvarConfiguracaoNoSupabase(config:Config):Promise<Banco> {
  const { error } = await clienteSupabase().from('shop_settings').update({
    name:config.nome.trim(), logo_url:config.logo || null, address:config.endereco || null,
    city:config.cidade || null, whatsapp:config.whatsapp, opens_at:config.abre,
    closes_at:config.fecha, open_days:config.dias, booking_notice_minutes:config.agendarMin,
    cancellation_notice_minutes:config.cancelarMin,
  }).eq('id', 1);
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function salvarFidelidadeNoSupabase(regra:Regra):Promise<Banco> {
  const { error } = await clienteSupabase().from('shop_settings').update({
    loyalty_type:regra.tipo, loyalty_goal:regra.meta, loyalty_value_cents:regra.valor,
  }).eq('id', 1);
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function salvarComissaoGratuitaNoSupabase(ligado:boolean):Promise<Banco> {
  const { error } = await clienteSupabase().from('shop_settings').update({ commission_on_free:ligado }).eq('id', 1);
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function salvarProfissionalNoSupabase(profissional:Profissional):Promise<Banco> {
  const payload = {
    id:profissional.id, name:profissional.nome.trim(), photo_url:profissional.foto || '',
    specialties:profissional.especialidades, bio:profissional.bio ?? '', phone:profissional.telefone ?? '',
    email:profissional.email ?? '', commission_percent:profissional.comissao, active:profissional.ativo,
    service_ids:profissional.servicos,
    adjustments:Object.fromEntries(Object.entries(profissional.ajustes ?? {}).map(([id, ajuste]) => [id, {
      price_cents:ajuste.preco ?? null, duration_minutes:ajuste.duracao ?? null,
    }])),
    weekly_schedule:(profissional.semana ?? []).map(turno => turno ? {
      start:turno.inicio, end:turno.fim, break_start:turno.pausaIni || '', break_end:turno.pausaFim || '',
    } : null),
    blocks:(profissional.bloqueios ?? []).map(bloqueio => ({
      starts_at:new Date(bloqueio.inicio).toISOString(), ends_at:new Date(bloqueio.fim).toISOString(), reason:bloqueio.motivo,
    })),
  };
  const { error } = await clienteSupabase().rpc('admin_save_professional', { p_professional:payload });
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function salvarAgendamentoAdministrativoNoSupabase(input:{
  id?:string; clienteId:string; profissionalId:string; servicoIds:string[]; inicio:string; status:string; pagamento:string;
}):Promise<Banco> {
  const { error } = await clienteSupabase().rpc('admin_upsert_appointment', {
    p_appointment_id:input.id ?? null, p_customer_id:input.clienteId,
    p_professional_id:input.profissionalId, p_service_ids:input.servicoIds,
    p_starts_at:new Date(input.inicio).toISOString(), p_status:input.status,
    p_payment_method:input.pagamento || null,
  });
  if (error) throw error;
  return carregarBancoDoSupabase();
}
