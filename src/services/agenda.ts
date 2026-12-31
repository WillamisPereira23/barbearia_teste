import { carregar, salvar } from '../repositories/db';
import { getConfig } from './config';
import { recompensa } from './fidelidade';
import type { Agendamento, Banco, Profissional } from '../types';

const min = (h:string) => Number(h.slice(0,2)) * 60 + Number(h.slice(3));
export const diaISO = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

export const turno = (p:Profissional, dia:number) => p.semana ? p.semana[dia] : p.jornada.dias.includes(dia)
  ? { inicio:p.jornada.inicio, fim:p.jornada.fim, pausaIni:p.jornada.pausa[0], pausaFim:p.jornada.pausa[1] } : null;
export function valores(banco:Banco, p:Profissional|undefined, ids:string[]) {
  return banco.servicos.filter(s => ids.includes(s.id)).reduce((t,s) => ({ duracao:t.duracao + (p?.ajustes?.[s.id]?.duracao ?? s.duracao),
    total:t.total + (p?.ajustes?.[s.id]?.preco ?? s.preco) }), { duracao:0, total:0 });
}
export const bloqueado = (p:Profissional, inicio:Date, duracao:number) => !!p.bloqueios?.some(b =>
  inicio.getTime() < new Date(b.fim).getTime() && inicio.getTime() + duracao*60000 > new Date(b.inicio).getTime());
function livre(banco:Banco, p:Profissional, inicio:Date, duracao:number, ignorar?:string) {
  const ini = inicio.getHours()*60 + inicio.getMinutes(), fim = ini + duracao, j = turno(p, inicio.getDay()), c = getConfig(banco);
  if (!c.dias.includes(inicio.getDay()) || ini < min(c.abre) || fim > min(c.fecha)) return false;
  if (!j || ini < min(j.inicio) || fim > min(j.fim) || bloqueado(p, inicio, duracao)) return false;
  if (j.pausaIni && j.pausaFim && ini < min(j.pausaFim) && fim > min(j.pausaIni)) return false;
  if (inicio.getTime() < Date.now() + c.agendarMin*60000) return false;
  return !banco.agendamentos.some(a => {
    if (a.id === ignorar || a.profissionalId !== p.id || a.status === 'cancelado') return false;
    const o = new Date(a.inicio).getTime();
    return inicio.getTime() < o + a.duracao*60000 && inicio.getTime() + duracao*60000 > o;
  });
}

// Retorna horário -> profissional. Sem preferência: escolhe quem tem menos atendimentos no dia
export function horarios(banco:Banco, profId:string, servicoIds:string[], dia:string, duracao:number, ignorar?:string) {
  const carga = (id:string) => banco.agendamentos.filter(a => a.profissionalId === id && a.status !== 'cancelado' && diaISO(new Date(a.inicio)) === dia).length;
  const profs = banco.profissionais.filter(p => p.ativo && (!profId || p.id === profId) && servicoIds.every(s => p.servicos.includes(s)))
    .sort((a,b) => carga(a.id) - carga(b.id));
  const lista:{ inicio:Date; profissionalId:string }[] = [];
  for (let m = 0; m < 1440; m += 15) {
    const inicio = new Date(`${dia}T00:00`); inicio.setMinutes(m);
    const p = profs.find(x => livre(banco, x, inicio, ignorar ? duracao : valores(banco, x, servicoIds).duracao, ignorar));
    if (p) lista.push({ inicio, profissionalId:p.id });
  }
  return lista;
}

export function agendar(dados:{ nome:string; telefone:string; profissionalId:string; servicoIds:string[]; inicio:Date; usarRecompensa?:boolean }) {
  const banco = carregar(); // relê antes de gravar para não duplicar horário
  const prof = banco.profissionais.find(p => p.id === dados.profissionalId)!;
  const { duracao, total } = valores(banco, prof, dados.servicoIds);
  if (!prof.ativo || !livre(banco, prof, dados.inicio, duracao)) return null;
  const digitos = (t:string) => t.replace(/\D/g,'');
  let cliente = banco.clientes.find(c => digitos(c.telefone) === digitos(dados.telefone));
  if (!cliente) { cliente = { id:`c${Date.now()}`, nome:dados.nome.trim(), telefone:dados.telefone, nascimento:'', observacoes:'' }; banco.clientes.push(cliente); }
  const ag:Agendamento = { id:`a${Date.now()}`, protocolo:`NV-${Date.now().toString(36).toUpperCase()}`, clienteId:cliente.id, profissionalId:prof.id,
    servicoIds:dados.servicoIds, inicio:dados.inicio.toISOString(), duracao, total, status:'pendente' };
  if (dados.usarRecompensa) {
    const r = recompensa(banco, cliente.id, prof, dados.servicoIds);
    if (r) { ag.resgate = r; ag.total = total - r.desconto; }
  }
  banco.agendamentos.push(ag); salvar(banco);
  return { banco, ag, cliente };
}

export const podeAlterar = (a:Agendamento, banco:Banco) => ['pendente','confirmado'].includes(a.status) &&
  new Date(a.inicio).getTime() - Date.now() >= getConfig(banco).cancelarMin*60000;

export function alterar(id:string, novoInicio?:Date) {
  const banco = carregar();
  const a = banco.agendamentos.find(x => x.id === id);
  if (!a || !podeAlterar(a, banco)) return null;
  if (novoInicio) {
    const p = banco.profissionais.find(x => x.id === a.profissionalId)!;
    if (!livre(banco, p, novoInicio, a.duracao, a.id)) return null;
    a.inicio = novoInicio.toISOString(); a.status = 'pendente';
  } else a.status = 'cancelado';
  salvar(banco); return banco;
}
