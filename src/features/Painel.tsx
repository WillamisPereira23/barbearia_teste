import { useEffect, useState } from 'react';
import { Vazio, useToast } from '../components/ui';
import { Horarios } from '../components/Horarios';
import { Cartao } from './Fidelidade';
import { podeAlterar } from '../services/agenda';
import { alterarAgendamentoDoCliente } from '../services/painel-data';
import { carregarBancoDoSupabase } from '../services/admin-data';
import { reais } from './Inicio';
import type { Banco, Sessao } from '../types';

export function Painel({ sessao, onMudar }:{ banco:Banco; sessao:Sessao; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [banco, setBanco] = useState<Banco>();
  const [erro, setErro] = useState<string>();
  const [tentativa, setTentativa] = useState(0);
  const [acao, setAcao] = useState<{ id:string; tipo:'cancelar'|'reagendar' }>();
  const [salvando, setSalvando] = useState(false);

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

  const aplicar = async (id:string, inicio?:Date) => {
    setSalvando(true);
    try {
      const atualizado = await alterarAgendamentoDoCliente(id, inicio);
      setBanco(atualizado); onMudar(atualizado); setAcao(undefined);
      avisar(inicio ? 'Horário reagendado.' : 'Agendamento cancelado.');
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível alterar o agendamento.');
    } finally { setSalvando(false); }
  };

  if (erro) return <section className="entrar grid gap-3"><h1 className="font-titulo font-extrabold text-3xl">Não foi possível abrir sua agenda</h1><p role="alert" className="text-ambar">{erro}</p><button className="underline justify-self-start" onClick={() => setTentativa(n => n+1)}>Tentar novamente</button></section>;
  if (!banco) return <section className="entrar"><h1 className="font-titulo font-extrabold text-3xl">Carregando seus agendamentos…</h1></section>;

  const lista = banco.agendamentos.filter(a => a.clienteId === sessao.id).sort((a,b) => a.inicio.localeCompare(b.inicio));
  return <section className="entrar">
    <h1 className="font-titulo font-extrabold text-3xl mb-5">Meus agendamentos</h1>
    <Cartao banco={banco} clienteId={sessao.id}/>
    {!lista.length && <Vazio texto="Nenhum agendamento por aqui ainda." />}
    <ul className="space-y-3">{lista.map((a,i) => <li key={a.id} style={{ animationDelay:`${i*40}ms` }} className="entrar rounded-xl bg-painel p-4 flex flex-wrap justify-between gap-3">
      <div><strong>{new Date(a.inicio).toLocaleString('pt-BR',{ dateStyle:'short', timeStyle:'short' })}</strong>
        <p className="text-marfim/60">{banco.clientes.find(c => c.id === a.clienteId)?.nome}, {a.servicosSnapshot?.map(s => s.nome).join(' + ') || a.servicoIds.map(id => banco.servicos.find(s => s.id === id)?.nome).join(' + ')} com {banco.profissionais.find(p => p.id === a.profissionalId)?.nome}</p></div>
      <div className="text-right"><span className="text-ambar">{reais(a.total)}</span><p className="text-sm capitalize">{a.status.replace('_',' ').replace('nao','não').replace('concluido','concluído')}</p></div>
      {podeAlterar(a, banco) && <div className="w-full">
        <button disabled={salvando} className="underline mr-4 disabled:opacity-50" onClick={() => setAcao({ id:a.id, tipo:'reagendar' })}>Reagendar</button>
        <button disabled={salvando} className="underline disabled:opacity-50" onClick={() => setAcao({ id:a.id, tipo:'cancelar' })}>Cancelar</button>
        {acao?.id === a.id && <div className="entrar mt-3">
          {acao.tipo === 'cancelar'
            ? <button disabled={salvando} className="rounded-full bg-ambar text-fundo px-4 py-2 disabled:opacity-50" onClick={() => void aplicar(a.id)}>Confirmar cancelamento</button>
            : <Horarios profId={a.profissionalId} servicoIds={a.servicoIds} escolhido={new Date(a.inicio)} onEscolher={inicio => void aplicar(a.id, inicio)}/>}
          <button disabled={salvando} className="mt-2 block" onClick={() => setAcao(undefined)}>Manter como está</button>
        </div>}
      </div>}
    </li>)}</ul>
  </section>;
}
