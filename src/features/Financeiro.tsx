import { useState } from 'react';
import { diaISO } from '../services/agenda';
import { Vazio } from '../components/ui';
import { reais } from './Inicio';
import { campo } from './Servicos';
import type { Banco, Agendamento } from '../types';

export function Financeiro({ banco }:{ banco:Banco }) {
  const hoje = diaISO(new Date());
  const [de, setDe] = useState(`${hoje.slice(0,7)}-01`);
  const [ate, setAte] = useState(hoje);
  const lista = banco.agendamentos.filter(a => { const d = diaISO(new Date(a.inicio)); return a.status === 'concluido' && d >= de && d <= ate; }).sort((a,b) => b.inicio.localeCompare(a.inicio));
  const soma = (l:Agendamento[]) => l.reduce((t,a) => t+a.total, 0);
  const formas = ['Pix','Cartão de Crédito','Cartão de Débito','Dinheiro',''];
  const comissao = (id:string) => lista.filter(a => a.profissionalId === id).reduce((t,a) => t + Math.round((a.comissaoBase ?? a.total) * (a.comissaoPct ?? banco.profissionais.find(p => p.id === id)!.comissao) / 100), 0);
  const linha = 'flex justify-between gap-3 py-2 border-b border-marfim/10';
  return <div className="entrar">
    <h1 className="font-titulo font-extrabold text-3xl mb-3">Financeiro</h1>
    <div className="flex flex-wrap gap-3 mb-4"><label>De <input type="date" className={campo} value={de} onChange={e => setDe(e.target.value)}/></label><label>Até <input type="date" className={campo} value={ate} onChange={e => setAte(e.target.value)}/></label></div>
    <p className="font-titulo text-4xl text-ambar">{reais(soma(lista))}</p><p className="text-marfim/60">{lista.length} atendimento(s) concluído(s)</p>
    <h2 className="font-titulo text-xl mt-5">Por forma de pagamento</h2>
    {formas.map(f => <p key={f} className={linha}><span>{f || 'Não informado'}</span><span>{reais(soma(lista.filter(a => (a.pagamento ?? '') === f)))}</span></p>)}
    <h2 className="font-titulo text-xl mt-5">Comissões</h2>
    {banco.profissionais.map(p => <p key={p.id} className={linha}><span>{p.nome}</span><span>{reais(comissao(p.id))}</span></p>)}
    <h2 className="font-titulo text-xl mt-5">Entradas</h2>
    {!lista.length && <Vazio texto="Nenhuma entrada no período."/>}
    {lista.map(a => <p key={a.id} className={linha}><span>{new Date(a.inicio).toLocaleDateString('pt-BR')}, {banco.clientes.find(c => c.id === a.clienteId)?.nome}</span><span>{reais(a.total)}</span></p>)}
  </div>;
}
