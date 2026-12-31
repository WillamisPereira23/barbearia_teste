import { supabase } from '../lib/supabase';
import type { Banco, Config, PacotePopular, Profissional, Servico } from '../types';

export async function carregarCatalogoPublicoNoSupabase():Promise<Banco> {
  if (!supabase) throw new Error('Supabase não está configurado. Confira o arquivo .env.local.');

  const [settings, services, professionals, assignments, packages] = await Promise.all([
    supabase.from('shop_settings').select('name, logo_url, address, city, whatsapp, opens_at, closes_at, open_days, booking_notice_minutes, cancellation_notice_minutes').eq('id', 1).single(),
    supabase.from('services').select('id, name, category, price_cents, duration_minutes, active').order('name'),
    supabase.from('professionals').select('id, name, photo_url, specialties, active').order('name'),
    supabase.from('professional_services').select('professional_id, service_id'),
    supabase.from('service_packages').select('id, name, price_cents, items, popular, active, sort_order').eq('active', true).order('sort_order').order('created_at'),
  ]);
  for (const result of [settings, services, professionals, assignments, packages]) {
    if (result.error) throw result.error;
  }

  const setting = settings.data;
  if (!setting) throw new Error('As configurações da barbearia não foram encontradas.');
  const config:Config = {
    nome:setting.name, logo:setting.logo_url ?? '', endereco:setting.address ?? '',
    cidade:setting.city ?? '', whatsapp:setting.whatsapp ?? '',
    abre:String(setting.opens_at).slice(0,5), fecha:String(setting.closes_at).slice(0,5),
    dias:setting.open_days ?? [], agendarMin:setting.booking_notice_minutes,
    cancelarMin:setting.cancellation_notice_minutes,
  };
  const servicos:Servico[] = (services.data ?? []).map(s => ({
    id:s.id, nome:s.name, categoria:s.category, preco:s.price_cents,
    duracao:s.duration_minutes, ativo:s.active,
  }));
  const servicosPorProfissional = new Map<string,string[]>();
  for (const assignment of assignments.data ?? []) {
    const ids = servicosPorProfissional.get(assignment.professional_id) ?? [];
    ids.push(assignment.service_id);
    servicosPorProfissional.set(assignment.professional_id, ids);
  }
  const profissionais:Profissional[] = (professionals.data ?? []).map(p => ({
    id:p.id, nome:p.name, foto:p.photo_url ?? '', especialidades:p.specialties ?? '',
    comissao:0, ativo:p.active,
    servicos:servicosPorProfissional.get(p.id) ?? [],
    jornada:{ dias:[], inicio:config.abre, fim:config.fecha, pausa:['',''] },
  }));
  const pacotes:PacotePopular[] = (packages.data ?? []).map(p => ({
    id:p.id, nome:p.name, preco:p.price_cents, itens:p.items ?? [], popular:p.popular,
    ativo:p.active, ordem:p.sort_order,
  }));

  return {
    config,
    servicos, pacotes, profissionais, clientes:[], agendamentos:[],
  };
}
