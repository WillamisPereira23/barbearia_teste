import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { diaISO } from '../services/agenda';
import { Vazio } from '../components/ui';
import { hora } from '../components/Horarios';
import { reais } from './Inicio';
import { campo } from './Servicos';
import type { Banco } from '../types';

function Grafico({ titulo, dados, moeda }:{ titulo:string; dados:{ n:string; v:number }[]; moeda?:boolean }) {
  return <div className="rounded-2xl bg-painel p-4 min-w-0"><h2 className="font-titulo text-lg mb-2">{titulo}</h2>
    {!dados.some(d => d.v) ? <Vazio texto="Sem dados no período."/> : <ResponsiveContainer width="100%" height={220}><BarChart data={dados}>
      <XAxis dataKey="n" stroke="#aaa49a" fontSize={11} interval={0} angle={-35} textAnchor="end" height={60}/><YAxis stroke="#aaa49a" fontSize={12} width={40} allowDecimals={false}/>
      <Tooltip cursor={{ fill:'#ffffff10' }} contentStyle={{ background:'#17191c', border:'1px solid #e3a53a' }} formatter={(v:number) => [moeda ? reais(v*100) : v, moeda ? 'Faturamento' : 'Agendamentos']}/>
      <Bar dataKey="v" fill="#e3a53a" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer>}
  </div>;
}

export function Dashboard({ banco }:{ banco:Banco }) {
  const hoje = diaISO(new Date());
  const atras = (n:number) => { const d = new Date(); d.setDate(d.getDate()-n); return diaISO(d); };
  const fimMes = diaISO(new Date(new Date().getFullYear(), new Date().getMonth()+1, 0));
  const [periodo, setPeriodo] = useState('Mês atual');
  const [livre, setLivre] = useState([atras(30), hoje]);
  const [de, ate] = ({ 'Hoje':[hoje,hoje], '7 dias':[atras(6),hoje], '30 dias':[atras(29),hoje], 'Mês atual':[hoje.slice(0,8)+'01',fimMes] } as Record<string,string[]>)[periodo] ?? livre;
  const dia = (iso:string) => diaISO(new Date(iso));
  const no = (iso:string) => dia(iso) >= de && dia(iso) <= ate;
  const todos = banco.agendamentos.filter(a => no(a.inicio));
  const feitos = todos.filter(a => a.status === 'concluido');
  const perdidos = todos.filter(a => a.status === 'cancelado' || a.status === 'nao_compareceu').length;
  const fechados = feitos.length + perdidos;
  const pct = (n:number) => fechados ? `${Math.round(n/fechados*100)}%` : '-';
  const fat = feitos.reduce((t,a) => t+a.total, 0);
  const novos = banco.clientes.filter(c => { const datas = banco.agendamentos.filter(a => a.clienteId === c.id).map(a => a.inicio).sort(); return datas[0] && no(datas[0]); }).length;
  const ativos = todos.filter(a => a.status !== 'cancelado');
  const porDia = [...new Set(feitos.map(a => dia(a.inicio)))].sort().map(d => ({ n:`${d.slice(8)}/${d.slice(5,7)}`, v:feitos.filter(a => dia(a.inicio) === d).reduce((t,a) => t+a.total,0)/100 }));
  const ranking = banco.profissionais.map(p => ({ n:p.nome, v:ativos.filter(a => a.profissionalId === p.id).length, r:feitos.filter(a => a.profissionalId === p.id).reduce((t,a) => t+a.total,0) })).sort((a,b) => b.r-a.r || b.v-a.v);
  const servicos = banco.servicos.map(s => ({ n:s.nome, v:ativos.filter(a => a.servicoIds.includes(s.id)).length })).sort((a,b) => b.v-a.v).slice(0,6);
  const horas = [...new Set(ativos.map(a => new Date(a.inicio).getHours()))].sort((a,b) => a-b).map(h => ({ n:`${h}h`, v:ativos.filter(a => new Date(a.inicio).getHours() === h).length }));
  const semana = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((n,i) => ({ n, v:ativos.filter(a => new Date(a.inicio).getDay() === i).length }));
  const proximos = banco.agendamentos.filter(a => dia(a.inicio) === hoje && ['pendente','confirmado'].includes(a.status) && new Date(a.inicio) >= new Date()).sort((a,b) => a.inicio.localeCompare(b.inicio));
  const niver = banco.clientes.filter(c => c.nascimento.slice(5,7) === hoje.slice(5,7));
  const kpis = [['Faturamento', reais(fat)], ['Agendamentos', todos.length], ['Ticket médio', reais(feitos.length ? Math.round(fat/feitos.length) : 0)], ['Conclusão', pct(feitos.length)], ['Cancelamento e falta', pct(perdidos)], ['Novos clientes', novos]];

  return <div className="entrar space-y-4">
    <h1 className="font-titulo font-extrabold text-3xl">Dashboard</h1>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Período" className={campo} value={periodo} onChange={e => setPeriodo(e.target.value)}>{['Hoje','7 dias','30 dias','Mês atual','Personalizado'].map(o => <option key={o}>{o}</option>)}</select>
      {periodo === 'Personalizado' && [0,1].map(i => <input key={i} aria-label={i ? 'Até' : 'De'} type="date" className={campo} value={livre[i]} onChange={e => setLivre(livre.map((v,j) => j === i ? e.target.value : v))}/>)}
    </div>
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">{kpis.map(([r,v]) => <div key={r} className="cartao rounded-2xl bg-painel p-4"><dt className="text-marfim/60 text-sm">{r}</dt><dd className="font-titulo text-2xl text-ambar">{v}</dd></div>)}</dl>
    <div className="grid gap-3 md:grid-cols-2">
      <Grafico titulo="Faturamento por dia" dados={porDia} moeda/>
      <Grafico titulo="Agendamentos por barbeiro" dados={ranking}/>
      <Grafico titulo="Serviços mais procurados" dados={servicos}/>
      <Grafico titulo="Horários de pico" dados={horas}/>
      <Grafico titulo="Dias de pico" dados={semana}/>
      <div className="rounded-2xl bg-painel p-4"><h2 className="font-titulo text-lg">Ranking por faturamento</h2><ol className="list-decimal pl-5">{ranking.map(p => <li key={p.n} className="py-1">{p.n}: {reais(p.r)}</li>)}</ol>
        <h2 className="font-titulo text-lg mt-4">Próximos de hoje</h2>{!proximos.length && <p className="text-marfim/60">Nenhum atendimento pela frente.</p>}
        {proximos.map(a => <p key={a.id}>{hora(new Date(a.inicio))}: {banco.clientes.find(c => c.id === a.clienteId)?.nome}</p>)}
        <h2 className="font-titulo text-lg mt-4">Aniversariantes do mês</h2>{!niver.length && <p className="text-marfim/60">Ninguém neste mês.</p>}
        {niver.map(c => <p key={c.id}>{c.nascimento.slice(8)}/{c.nascimento.slice(5,7)}: {c.nome}</p>)}</div>
    </div>
  </div>;
}
