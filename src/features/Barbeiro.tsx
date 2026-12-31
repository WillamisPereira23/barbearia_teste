import { useEffect, useState } from 'react';
import { diaISO } from '../services/agenda';
import { proximos, rotulos } from '../services/atendimento';
import { alterarStatusDoBarbeiro } from '../services/painel-data';
import { carregarBancoDoSupabase } from '../services/admin-data';
import { Vazio, useToast } from '../components/ui';
import { hora } from '../components/Horarios';
import { reais } from './Inicio';
import type { Banco, Status } from '../types';

export function Barbeiro({ id, onMudar }:{ banco:Banco; id:string; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [banco, setBanco] = useState<Banco>();
  const [erro, setErro] = useState<string>();
  const [tentativa, setTentativa] = useState(0);
  const [aba, setAba] = useState<'Hoje'|'Semana'|'Comissões'>('Hoje');
  const [semana, setSemana] = useState(0);
  const [salvando, setSalvando] = useState<string>();

  useEffect(() => {
    let ativo = true;
    setErro(undefined);
    void carregarBancoDoSupabase().then(dados => {
      if (ativo) { setBanco(dados); onMudar(dados); }
    }).catch(e => {
      if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar sua agenda.');
    });
    return () => { ativo = false; };
  }, [onMudar, tentativa]);

  const mudar = async (agId:string, status:Status) => {
    setSalvando(agId);
    try {
      const atualizado = await alterarStatusDoBarbeiro(agId, status);
      setBanco(atualizado); onMudar(atualizado);
      avisar(`Status alterado para ${rotulos[status]}.`);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível mudar o status. Atualize a agenda.');
    } finally { setSalvando(undefined); }
  };

  if (erro) return <section className="entrar grid gap-3"><h1 className="font-titulo font-extrabold text-3xl">Não foi possível abrir sua agenda</h1><p role="alert" className="text-ambar">{erro}</p><button className="underline justify-self-start" onClick={() => setTentativa(n => n+1)}>Tentar novamente</button></section>;
  if (!banco) return <section className="entrar"><h1 className="font-titulo font-extrabold text-3xl">Carregando sua agenda…</h1></section>;

  const prof = banco.profissionais.find(p => p.id === id);
  if (!prof) return <section className="entrar"><h1 className="font-titulo font-extrabold text-3xl">Profissional não encontrado</h1></section>;
  const meus = banco.agendamentos.filter(a => a.profissionalId === id).sort((a,b) => a.inicio.localeCompare(b.inicio));
  const seg = new Date(); seg.setHours(0,0,0,0); seg.setDate(seg.getDate() - ((seg.getDay()+6)%7) + semana*7);
  const dom = new Date(seg); dom.setDate(dom.getDate()+6);
  const hoje = diaISO(new Date());
  const concluidos = meus.filter(a => a.status === 'concluido' && diaISO(new Date(a.inicio)).slice(0,7) === hoje.slice(0,7));
  const comissao = (a:typeof meus[number]) => Math.round((a.comissaoBase ?? a.total) * (a.comissaoPct ?? prof.comissao) / 100);
  const lista = aba === 'Comissões' ? concluidos : meus.filter(a => {
    const d = diaISO(new Date(a.inicio));
    return aba === 'Hoje' ? d === hoje : d >= diaISO(seg) && d <= diaISO(dom);
  });

  return <section className="entrar">
    <h1 className="font-titulo font-extrabold text-3xl mb-4">Minha agenda</h1>
    <nav className="flex gap-2 mb-4">{(['Hoje','Semana','Comissões'] as const).map(n => <button key={n} onClick={() => setAba(n)} className={`rounded-full px-4 py-2 transition ${aba === n ? 'bg-ambar text-fundo' : 'bg-painel'}`}>{n}</button>)}</nav>
    {aba === 'Semana' && <div className="flex items-center gap-3 mb-3">
      <button className="underline" onClick={() => setSemana(semana-1)}>Anterior</button>
      <strong>{seg.toLocaleDateString('pt-BR')} a {dom.toLocaleDateString('pt-BR')}</strong>
      <button className="underline" onClick={() => setSemana(semana+1)}>Próxima</button></div>}
    {aba === 'Comissões' && <dl className="grid grid-cols-3 gap-3 mb-4">{[['Atendimentos no mês', concluidos.length], ['Valor dos serviços', reais(concluidos.reduce((t,a) => t+a.total,0))], ['Sua comissão', reais(concluidos.reduce((t,a) => t+comissao(a),0))]].map(([r,v]) =>
      <div key={r} className="rounded-xl bg-painel p-4"><dt className="text-marfim/60 text-sm">{r}</dt><dd className="font-titulo text-xl text-ambar">{v}</dd></div>)}</dl>}
    <div key={aba+semana}>
      {!lista.length && <Vazio texto={aba === 'Comissões' ? 'Nenhum atendimento concluído neste mês.' : 'Nenhum atendimento neste período.'}/>}
      <ul className="space-y-3">{lista.map((a,i) => { const d = new Date(a.inicio); return <li key={a.id} style={{ animationDelay:`${i*50}ms` }} className="entrar rounded-xl bg-painel p-4">
        <div className="flex flex-wrap justify-between gap-2">
          <strong>{d.toLocaleDateString('pt-BR',{ weekday:'short', day:'2-digit', month:'2-digit' })}, {hora(d)}</strong>
          <span className={a.status === 'concluido' ? 'text-ambar' : ''}>{rotulos[a.status]}</span></div>
        <p>{banco.clientes.find(c => c.id === a.clienteId)?.nome}</p>
        <p className="text-marfim/60">{a.servicosSnapshot?.map(s => s.nome).join(' + ') || a.servicoIds.map(s => banco.servicos.find(x => x.id === s)?.nome).join(' + ')}, {reais(a.total)}{aba === 'Comissões' && `, comissão ${reais(comissao(a))}`}</p>
        {aba !== 'Comissões' && <div className="flex flex-wrap gap-2 mt-2">{proximos(a).map(([s,texto]) => <button key={texto} disabled={salvando === a.id} onClick={() => void mudar(a.id, s)} className="rounded-full border border-ambar/60 px-4 py-1.5 transition hover:bg-ambar hover:text-fundo active:scale-95 disabled:opacity-50">{texto}</button>)}</div>}
      </li>; })}</ul>
    </div>
  </section>;
}
