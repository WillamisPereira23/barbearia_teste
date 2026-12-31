import type { Banco, Regra } from '../types';

export const regraDe = (b:Banco):Regra => b.fidelidade ?? { tipo:'cortes', meta:10, valor:2000 };
const cortes = (b:Banco, ids:string[]) => b.servicos.filter(s => ids.includes(s.id) && /^corte/i.test(s.nome));

// O extrato é calculado a partir dos agendamentos; cancelamentos estornam os movimentos.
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
