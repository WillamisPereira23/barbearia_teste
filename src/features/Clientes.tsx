import { useState } from 'react';
import { salvarClienteNoSupabase } from '../services/admin-data';
import { rotulos } from '../services/atendimento';
import { Vazio, useToast } from '../components/ui';
import { reais } from './Inicio';
import { campo, botao } from './Servicos';
import type { Banco, Cliente } from '../types';

export function Clientes({ banco, onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [busca, setBusca] = useState('');
  const [c, setC] = useState<Cliente>();
  const [salvando, setSalvando] = useState(false);
  const historico = (id:string) => banco.agendamentos.filter(a => a.clienteId === id).sort((a,b) => b.inicio.localeCompare(a.inicio));
  const resumo = (id:string) => {
    const v = historico(id).filter(a => a.status === 'concluido');
    const intervalo = v.length > 1 ? Math.round((+new Date(v[0].inicio) - +new Date(v[v.length-1].inicio)) / 86400000 / (v.length-1)) : 0;
    return `${v.length} visita(s), ${reais(v.reduce((t,a) => t+a.total,0))} gastos${intervalo ? `, volta a cada ${intervalo} dia(s)` : ''}`;
  };
  const gravar = async () => { setSalvando(true); try { onMudar(await salvarClienteNoSupabase(c!)); setC(undefined); avisar("Cliente salvo no Supabase."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao salvar cliente."); } finally { setSalvando(false); } };
  const lista = banco.clientes.filter(x => `${x.nome} ${x.telefone}`.toLowerCase().includes(busca.toLowerCase()));

  if (c) return <div className="entrar grid gap-3 max-w-lg">
    <label className="grid">Nome<input className={campo} value={c.nome} onChange={e => setC({ ...c, nome:e.target.value })}/></label>
    <label className="grid">Telefone<input className={campo} value={c.telefone} onChange={e => setC({ ...c, telefone:e.target.value })}/></label>
    <label className="grid">Nascimento<input type="date" className={campo} value={c.nascimento} onChange={e => setC({ ...c, nascimento:e.target.value })}/></label>
    <label className="grid">Observações<textarea rows={3} className={campo} value={c.observacoes} onChange={e => setC({ ...c, observacoes:e.target.value })} placeholder="Preferências de corte"/></label>
    <div className="flex justify-end gap-3"><button onClick={() => setC(undefined)}>Voltar</button><button className={botao} disabled={salvando} onClick={() => void gravar()}>Salvar</button></div>
    <p className="text-ambar">{resumo(c.id)}</p>
    <ul>{historico(c.id).map(a => <li key={a.id} className="py-2 border-b border-marfim/10">{new Date(a.inicio).toLocaleDateString('pt-BR')}, {a.servicoIds.map(s => banco.servicos.find(x => x.id === s)?.nome).join(' + ')}, {rotulos[a.status]}</li>)}</ul>
  </div>;

  return <>
    <div className="flex flex-wrap justify-between gap-3 mb-4"><h1 className="font-titulo font-extrabold text-3xl">Clientes</h1>
      <button className={botao} onClick={() => setC({ id:crypto.randomUUID(), nome:'', telefone:'', nascimento:'', observacoes:'' })}>Novo cliente</button></div>
    <input aria-label="Buscar cliente" placeholder="Buscar por nome ou telefone" className={`${campo} w-full mb-3`} value={busca} onChange={e => setBusca(e.target.value)}/>
    {!lista.length && <Vazio texto="Nenhum cliente encontrado."/>}
    <ul>{lista.map(x => <li key={x.id} className="flex justify-between gap-3 py-3 border-b border-marfim/10"><div>{x.nome}<p className="text-marfim/60">{resumo(x.id)}</p></div><button className="underline" onClick={() => setC(x)}>Abrir</button></li>)}</ul>
  </>;
}
