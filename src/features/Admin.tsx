import { lazy, Suspense, useEffect, useState } from 'react';
import { diaISO } from '../services/agenda';
import { rotulos } from '../services/atendimento';
import { salvarAgendamentoAdministrativoNoSupabase } from '../services/admin-data';
import { Vazio, useToast } from '../components/ui';
import { hora } from '../components/Horarios';
import { reais } from './Inicio';
import { carregarBancoDoSupabase } from '../services/admin-data';
import type { Banco, Status } from '../types';

const campo = 'rounded-lg bg-fundo border border-marfim/20 p-2';
const botao = 'rounded-full bg-ambar text-fundo font-semibold px-5 py-2 active:scale-95';
const Dashboard = lazy(() => import('./Dashboard').then(m => ({ default:m.Dashboard })));
const Configuracoes = lazy(() => import('./Configuracoes').then(m => ({ default:m.Configuracoes })));
const RegraFidelidade = lazy(() => import('./Fidelidade').then(m => ({ default:m.RegraFidelidade })));
const Financeiro = lazy(() => import('./Financeiro').then(m => ({ default:m.Financeiro })));
const Equipe = lazy(() => import('./Equipe').then(m => ({ default:m.Equipe })));
const Clientes = lazy(() => import('./Clientes').then(m => ({ default:m.Clientes })));
const ServicosTab = lazy(() => import('./Servicos').then(m => ({ default:m.Servicos })));
const PacotesTab = lazy(() => import('./Pacotes').then(m => ({ default:m.Pacotes })));

interface Form { id?:string; clienteId:string; profissionalId:string; servicoIds:string[]; inicio:string; status:Status; pagamento:string }

export function Admin({ onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [banco, setBanco] = useState<Banco|null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string|null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [aba, setAba] = useState('Dashboard');
  const [dia, setDia] = useState(diaISO(new Date()));
  const [modo, setModo] = useState<'dia'|'semana'>('dia');
  const [filtro, setFiltro] = useState('');
  const [form, setForm] = useState<Form>();
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    let ativo = true;
    setCarregando(true); setErroCarga(null);
    void carregarBancoDoSupabase().then(
      dados => { if (ativo) setBanco(dados); },
      erro => { if (ativo) setErroCarga(erro instanceof Error ? erro.message : 'Não foi possível carregar os dados do Supabase.'); },
    ).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [tentativa]);
  if (carregando) return <section className="entrar"><h1 className="font-titulo font-extrabold text-3xl">Carregando dados reais do Supabase…</h1></section>;
  if (erroCarga || !banco) return <section className="entrar grid gap-3"><h1 className="font-titulo font-extrabold text-3xl">Não foi possível abrir o painel</h1><p role="alert" className="text-ambar">{erroCarga ?? 'Nenhum dado administrativo foi carregado.'}</p><button className={botao} onClick={() => setTentativa(n => n+1)}>Tentar novamente</button></section>;
  const atualizarBanco = (novo:Banco) => { setBanco(novo); onMudar(novo); };
  const ini = new Date(`${dia}T00:00`);
  if (modo === 'semana') ini.setDate(ini.getDate() - ((ini.getDay()+6)%7));
  const fim = new Date(ini); if (modo === 'semana') fim.setDate(fim.getDate()+6);
  const lista = banco.agendamentos.filter(a => { const d = diaISO(new Date(a.inicio)); return d >= diaISO(ini) && d <= diaISO(fim) && (!filtro || a.profissionalId === filtro); })
    .sort((a,b) => a.inicio.localeCompare(b.inicio));
  const nome = (l:{ id:string; nome:string }[], id:string) => l.find(x => x.id === id)?.nome;
  const set = (p:Partial<Form>) => setForm({ ...form!, ...p });
  const gravar = async () => {
    setSalvando(true);
    try {
      atualizarBanco(await salvarAgendamentoAdministrativoNoSupabase(form!));
      setForm(undefined); avisar('Agendamento salvo no Supabase.');
    } catch (e) {
      const mensagem = e instanceof Error
        ? e.message
        : e && typeof e === 'object' && 'message' in e && typeof e.message === 'string'
          ? e.message
          : 'Não foi possível salvar o agendamento.';
      avisar(mensagem);
    }
    finally { setSalvando(false); }
  };
  const local = (iso:string) => { const d = new Date(iso); return `${diaISO(d)}T${hora(d)}`; };


  return <section className="entrar">
    <nav className="flex flex-wrap gap-2 mb-5">{['Dashboard','Agenda','Serviços','Equipe','Clientes','Fidelidade','Financeiro','Configurações'].map(n => <button key={n} onClick={() => setAba(n)} className={`rounded-full px-4 py-2 ${aba === n ? 'bg-ambar text-fundo' : 'bg-painel'}`}>{n}</button>)}</nav>
    <nav className="mb-5 flex gap-2"><button onClick={() => setAba('Pacotes')} className={`rounded-full px-4 py-2 ${aba === 'Pacotes' ? 'bg-ambar text-fundo' : 'bg-painel'}`}>Pacotes</button></nav>
    <Suspense fallback={<p className="py-6" aria-live="polite">Carregando aba…</p>}>
    {aba === 'Pacotes' ? <PacotesTab banco={banco} onMudar={atualizarBanco}/> : aba === 'Dashboard' ? <Dashboard banco={banco}/> : aba === 'Configurações' ? <Configuracoes banco={banco} onMudar={atualizarBanco}/> : aba === 'Fidelidade' ? <RegraFidelidade banco={banco} onMudar={atualizarBanco}/> : aba === 'Financeiro' ? <Financeiro banco={banco}/> : aba === 'Equipe' ? <Equipe banco={banco} onMudar={atualizarBanco}/> : aba === 'Clientes' ? <Clientes banco={banco} onMudar={atualizarBanco}/> : aba === 'Serviços' ? <ServicosTab banco={banco} onMudar={atualizarBanco}/> : <>
      <h1 className="font-titulo font-extrabold text-3xl mb-4">Agenda geral</h1>
      <div className="flex flex-wrap gap-2 mb-4">
        <input aria-label="Data" type="date" value={dia} onChange={e => e.target.value && setDia(e.target.value)} className={campo}/>
        <select aria-label="Período" value={modo} onChange={e => setModo(e.target.value as 'dia'|'semana')} className={campo}><option value="dia">Dia</option><option value="semana">Semana</option></select>
        <select aria-label="Barbeiro" value={filtro} onChange={e => setFiltro(e.target.value)} className={campo}><option value="">Todos os barbeiros</option>{banco.profissionais.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
        <button className={botao} onClick={() => setForm({ clienteId:'', profissionalId:filtro, servicoIds:[], inicio:`${dia}T09:00`, status:'confirmado', pagamento:'' })}>Novo encaixe</button>
      </div>
      {form && <div role="dialog" aria-label="Agendamento" className="fixed inset-0 z-10 bg-black/70 grid place-items-center p-4">
        <div className="entrar bg-painel rounded-2xl p-5 w-full max-w-md max-h-full overflow-y-auto grid gap-3 border border-ambar/40">
          <label>Cliente<select value={form.clienteId} onChange={e => set({ clienteId:e.target.value })} className={`${campo} w-full`}><option value="">Selecione</option>{banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Barbeiro<select value={form.profissionalId} onChange={e => set({ profissionalId:e.target.value })} className={`${campo} w-full`}><option value="">Selecione</option>{banco.profissionais.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          <fieldset><legend>Serviços</legend>{banco.servicos.filter(s => s.ativo || form.servicoIds.includes(s.id)).map(s => <label key={s.id} className="inline-flex gap-1 mr-4"><input type="checkbox" checked={form.servicoIds.includes(s.id)} onChange={e => set({ servicoIds:e.target.checked ? [...form.servicoIds, s.id] : form.servicoIds.filter(i => i !== s.id) })}/>{s.nome}</label>)}</fieldset>
          <label>Data e hora<input type="datetime-local" value={form.inicio} onChange={e => set({ inicio:e.target.value })} className={`${campo} w-full`}/></label>
          <label>Status<select value={form.status} onChange={e => set({ status:e.target.value as Status })} className={`${campo} w-full`}>{Object.entries(rotulos).map(([v,r]) => <option key={v} value={v}>{r}</option>)}</select></label>
          <label>Pagamento<select value={form.pagamento} onChange={e => set({ pagamento:e.target.value })} className={`${campo} w-full`}><option value="">Não informado</option>{['Pix','Cartão de Crédito','Cartão de Débito','Dinheiro'].map(p => <option key={p}>{p}</option>)}</select></label>
          <div className="flex justify-end gap-3"><button disabled={salvando} onClick={() => setForm(undefined)}>Fechar</button><button disabled={salvando} className={botao} onClick={() => void gravar()}>{salvando ? 'Salvando…' : 'Salvar'}</button></div>
        </div></div>}
      {!lista.length && <Vazio texto="Nenhum agendamento neste período."/>}
      <ul className="space-y-3">{lista.map(a => <li key={a.id} className="entrar rounded-xl bg-painel p-4 flex flex-wrap justify-between gap-3 border-l-4 border-ambar">
        <div><strong>{new Date(a.inicio).toLocaleDateString('pt-BR')}, {hora(new Date(a.inicio))}</strong><p>{nome(banco.clientes, a.clienteId)} com {nome(banco.profissionais, a.profissionalId)}</p>
          <p className="text-marfim/60">{a.servicoIds.map(s => nome(banco.servicos, s)).join(' + ')}, {reais(a.total)}</p></div>
        <div className="text-right"><p>{rotulos[a.status]}</p><p className="text-marfim/60">{a.pagamento}</p>
          <button className="underline" onClick={() => setForm({ id:a.id, clienteId:a.clienteId, profissionalId:a.profissionalId, servicoIds:a.servicoIds, inicio:local(a.inicio), status:a.status, pagamento:a.pagamento ?? '' })}>Editar</button></div>
      </li>)}</ul>
    </>}
    </Suspense>
  </section>;
}
