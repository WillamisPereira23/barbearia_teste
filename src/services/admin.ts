import { carregar, salvar } from '../repositories/db';
import { baseComissao } from './fidelidade';
import { diaISO, valores, bloqueado } from './agenda';
import type { Cliente, Profissional, Servico, Status } from '../types';

export interface Form { id?:string; clienteId:string; profissionalId:string; servicoIds:string[]; inicio:string; status:Status; pagamento:string }

// Encaixe pode ignorar expediente e antecedência, mas nunca sobrepor outro atendimento
export function salvarAgendamento(f:Form) {
  const banco = carregar();
  const antigo = banco.agendamentos.find(a => a.id === f.id);
  const inicio = new Date(f.inicio);
  if (!f.clienteId || !f.profissionalId || !f.servicoIds.length || isNaN(inicio.getTime())) return 'Preencha cliente, barbeiro, serviço e horário.';
  if (['concluido','nao_compareceu','em_atendimento'].includes(f.status) && diaISO(inicio) > diaISO(new Date())) return 'Esse status não vale para um dia futuro.';
  const prof = banco.profissionais.find(p => p.id === f.profissionalId)!;
  const mesmos = antigo && antigo.profissionalId === f.profissionalId && [...antigo.servicoIds].sort().join() === [...f.servicoIds].sort().join();
  const v = valores(banco, prof, f.servicoIds);
  const duracao = mesmos ? antigo.duracao : v.duracao;
  const total = mesmos ? antigo.total : v.total;
  const conflito = f.status !== 'cancelado' && banco.agendamentos.some(a => {
    if (a.id === f.id || a.profissionalId !== f.profissionalId || a.status === 'cancelado') return false;
    const o = new Date(a.inicio).getTime();
    return inicio.getTime() < o + a.duracao*60000 && inicio.getTime() + duracao*60000 > o;
  });
  if (f.status !== 'cancelado' && bloqueado(prof, inicio, duracao)) return 'O barbeiro está com a agenda bloqueada nesse período.';
  if (conflito) return 'O barbeiro já tem atendimento nesse horário.';
  const comissaoPct = f.status !== 'concluido' ? undefined : (antigo?.profissionalId === f.profissionalId ? antigo.comissaoPct : undefined) ?? banco.profissionais.find(p => p.id === f.profissionalId)!.comissao;
  const comissaoBase = f.status !== 'concluido' ? undefined
    : (mesmos && antigo.status === 'concluido' ? antigo.comissaoBase : undefined) ?? baseComissao(banco, { total, resgate:mesmos ? antigo.resgate : undefined });
  const ag = { comissaoBase, ...f, id:antigo?.id ?? `a${Date.now()}`, protocolo:antigo?.protocolo ?? `NV-${Date.now().toString(36).toUpperCase()}`, inicio:inicio.toISOString(), duracao, total, comissaoPct };
  if (antigo) { Object.assign(antigo, ag); if (!mesmos) delete antigo.resgate; } else banco.agendamentos.push(ag);
  salvar(banco); return banco;
}

export function salvarServico(s:Servico) {
  const banco = carregar();
  const i = banco.servicos.findIndex(x => x.id === s.id);
  if (i >= 0) banco.servicos[i] = s;
  else { banco.servicos.push(s); banco.profissionais.forEach(p => p.servicos.push(s.id)); }
  salvar(banco); return banco;
}

// Serviço já usado é apenas desativado, para preservar o histórico
export function excluirServico(id:string) {
  const banco = carregar();
  const usado = banco.agendamentos.some(a => a.servicoIds.includes(id));
  if (usado) banco.servicos.find(s => s.id === id)!.ativo = false;
  else banco.servicos = banco.servicos.filter(s => s.id !== id);
  salvar(banco); return { banco, usado };
}

export function salvarProfissional(p:Profissional) {
  const banco = carregar(); const i = banco.profissionais.findIndex(x => x.id === p.id);
  if (i >= 0) banco.profissionais[i] = p; else banco.profissionais.push(p);
  salvar(banco); return banco;
}
export function salvarCliente(c:Cliente) {
  const banco = carregar(); const d = (t:string) => t.replace(/\D/g,'');
  if (!c.nome.trim() || d(c.telefone).length < 10) return 'Informe nome e telefone com DDD.';
  if (banco.clientes.some(x => x.id !== c.id && d(x.telefone) === d(c.telefone))) return 'Já existe um cliente com esse telefone.';
  const i = banco.clientes.findIndex(x => x.id === c.id);
  if (i >= 0) banco.clientes[i] = c; else banco.clientes.push(c);
  salvar(banco); return banco;
}
