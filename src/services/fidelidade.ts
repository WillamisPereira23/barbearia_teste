import { carregar, salvar } from '../repositories/db';
import type { Agendamento, Banco, Profissional, Regra } from '../types';

export const regraDe = (b:Banco):Regra => b.fidelidade ?? { tipo:'cortes', meta:10, valor:2000 };
const cortes = (b:Banco, ids:string[]) => b.servicos.filter(s => ids.includes(s.id) && /^corte/i.test(s.nome));

// Extrato calculado a partir dos agendamentos: desfazer ou cancelar estorna sozinho
export function extrato(b:Banco, clienteId:string) {
  const regra = regraDe(b);
  const movs = b.agendamentos.filter(a => a.clienteId === clienteId).flatMap(a => {
    const lista:{ data:string; qtd:number }[] = [];
    if (a.resgate?.tipo === regra.tipo && !['cancelado','nao_compareceu'].includes(a.status)) lista.push({ data:a.inicio, qtd:-a.resgate.custo });
    const ganho = regra.tipo === 'pontos' ? Math.floor(a.total/100) : (!a.resgate && cortes(b, a.servicoIds).length ? 1 : 0);
    if (a.status === 'concluido' && ganho) lista.push({ data:a.inicio, qtd:ganho });
    return lista;
  }).sort((x,y) => y.data.localeCompare(x.data));
  return { regra, movs, saldo:Math.max(0, movs.reduce((t,m) => t+m.qtd, 0)) };
}

export function recompensa(b:Banco, clienteId:string, prof:Profissional, ids:string[]) {
  const { regra, saldo } = extrato(b, clienteId);
  if (saldo < regra.meta) return null;
  const preco = (id:string, padrao:number) => prof.ajustes?.[id]?.preco ?? padrao;
  const total = b.servicos.filter(s => ids.includes(s.id)).reduce((t,s) => t + preco(s.id, s.preco), 0);
  const corte = cortes(b, ids)[0];
  const desconto = regra.tipo === 'pontos' ? Math.min(regra.valor, total) : corte ? preco(corte.id, corte.preco) : 0;
  return desconto ? { tipo:regra.tipo, custo:regra.meta, desconto } : null;
}

export function salvarRegra(r:Regra) { const b = carregar(); b.fidelidade = r; salvar(b); return b; }

// Valor sobre o qual a comissão é calculada, gravado no momento da conclusão
export const baseComissao = (b:Banco, a:Pick<Agendamento,'total'|'resgate'>) =>
  a.total + (b.comissaoNoGratis && a.resgate?.tipo === 'cortes' ? a.resgate.desconto : 0);
export function salvarComissaoNoGratis(ligado:boolean) { const b = carregar(); b.comissaoNoGratis = ligado; salvar(b); return b; }
