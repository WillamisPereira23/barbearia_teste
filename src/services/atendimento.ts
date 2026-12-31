import type { Agendamento, Status } from '../types';
import { diaISO } from './agenda';

export const rotulos:Record<Status,string> = { pendente:'Pendente', confirmado:'Confirmado', em_atendimento:'Em atendimento', concluido:'Concluído', cancelado:'Cancelado', nao_compareceu:'Não compareceu' };

export function proximos(a:Agendamento):[Status,string][] {
  const inicio = new Date(a.inicio), chegou = diaISO(inicio) <= diaISO(new Date()), passou = inicio.getTime() <= Date.now();
  const lista:[Status,string][] = [];
  if (a.status === 'pendente') lista.push(['confirmado','Confirmar']);
  if (a.status === 'confirmado' && chegou) lista.push(['em_atendimento','Iniciar']);
  if (['confirmado','em_atendimento'].includes(a.status) && chegou) lista.push(['concluido','Concluir']);
  if (['pendente','confirmado'].includes(a.status) && passou) lista.push(['nao_compareceu','Marcar falta']);
  if (['concluido','nao_compareceu'].includes(a.status)) lista.push(['confirmado','Desfazer']);
  return lista;
}
