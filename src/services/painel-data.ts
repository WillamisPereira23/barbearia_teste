import type { Status } from '../types';
import { supabase } from '../lib/supabase';
import { carregarBancoDoSupabase } from './admin-data';

function clienteSupabase() {
  if (!supabase) throw new Error('Supabase não está configurado.');
  return supabase;
}

export async function alterarAgendamentoDoCliente(id:string, inicio?:Date) {
  const { error } = await clienteSupabase().rpc('customer_update_appointment', {
    p_appointment_id:id,
    p_new_starts_at:inicio?.toISOString() ?? null,
  });
  if (error) throw error;
  return carregarBancoDoSupabase();
}

export async function alterarStatusDoBarbeiro(id:string, status:Status) {
  const { error } = await clienteSupabase().rpc('barber_update_appointment_status', {
    p_appointment_id:id,
    p_status:status,
  });
  if (error) throw error;
  return carregarBancoDoSupabase();
}
