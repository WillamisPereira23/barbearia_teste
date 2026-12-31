import { supabase } from '../lib/supabase';
import type { Servico } from '../types';

export interface ProfissionalReserva {
  id:string;
  nome:string;
  foto:string;
  especialidades:string;
}

export interface HorarioReserva {
  profissionalId:string;
  inicio:string;
  duracao:number;
  total:number;
}

export interface ReservaCriada {
  id:string;
  protocolo:string;
  inicio:string;
  duracao:number;
  total:number;
  profissionalId:string;
}

function clienteSupabase() {
  if (!supabase) throw new Error('Configure o Supabase em .env.local antes de agendar.');
  return supabase;
}

export async function servicosParaAgendar():Promise<Servico[]> {
  const { data, error } = await clienteSupabase()
    .from('services')
    .select('id, name, category, price_cents, duration_minutes')
    .eq('active', true)
    .order('name');
  if (error) throw error;
  return (data ?? []).map((s:any) => ({
    id:s.id, nome:s.name, categoria:s.category, preco:s.price_cents,
    duracao:s.duration_minutes, ativo:true,
  }));
}

export async function profissionaisParaAgendar(serviceIds:string[]):Promise<ProfissionalReserva[]> {
  const { data, error } = await clienteSupabase().rpc('list_booking_professionals', {
    p_service_ids:serviceIds,
  });
  if (error) throw error;
  return (data ?? []).map((p:any) => ({
    id:p.professional_id, nome:p.name, foto:p.photo_url ?? '', especialidades:p.specialties ?? '',
  }));
}

export async function horariosDisponiveis(serviceIds:string[], day:string, professionalId?:string):Promise<HorarioReserva[]> {
  const { data, error } = await clienteSupabase().rpc('available_booking_slots', {
    p_service_ids:serviceIds,
    p_day:day,
    p_professional_id:professionalId || null,
  });
  if (error) throw error;
  return (data ?? []).map((slot:any) => ({
    profissionalId:slot.professional_id, inicio:slot.starts_at,
    duracao:slot.duration_minutes, total:slot.total_cents,
  }));
}

export async function telefoneDoCliente(authId:string):Promise<string> {
  const { data, error } = await clienteSupabase()
    .from('customers')
    .select('phone')
    .eq('auth_user_id', authId)
    .maybeSingle();
  if (error) throw error;
  return data?.phone ?? '';
}

export async function criarReservaNoServidor(input:{ serviceIds:string[]; professionalId:string; startsAt:string; phone:string }):Promise<ReservaCriada> {
  const { data, error } = await clienteSupabase().rpc('create_appointment', {
    p_service_ids:input.serviceIds,
    p_professional_id:input.professionalId,
    p_starts_at:input.startsAt,
    p_phone:input.phone,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('O servidor não retornou a confirmação do agendamento.');
  return {
    id:row.appointment_id, protocolo:row.protocol, inicio:row.starts_at,
    duracao:row.duration_minutes, total:row.total_cents, profissionalId:row.professional_id,
  };
}
