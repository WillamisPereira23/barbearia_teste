import { useEffect, useRef, useState } from 'react';
import { Scissors, CalendarDays, LogOut } from 'lucide-react';
import { carregar } from '../repositories/db';
import { entrarComGoogle, observarSessao, sairDoSupabase } from '../services/auth';
import { BarberPole } from '../components/BarberPole';
import { Rodape } from '../components/Rodape';
import { Entrar } from '../features/Entrar';
import { getConfig } from '../services/config';
import { Inicio } from '../features/Inicio';
import { Agendamento } from '../features/Agendamento';
import { Barbeiro } from '../features/Barbeiro';
import { Admin } from '../features/Admin';
import { Painel } from '../features/Painel';
import type { Banco, Sessao } from '../types';

export default function App() {
  const [banco, setBanco] = useState<Banco|null>(null);
  const [sessao, setSessao] = useState<Sessao|null>(null);
  const [authCarregando, setAuthCarregando] = useState(true);
  const [authErro, setAuthErro] = useState<string|null>(null);
  const [tela, setTela] = useState<'inicio'|'painel'|'agendar'|'entrar'>('inicio');
  const [inicial, setInicial] = useState<string|undefined>(() => sessionStorage.getItem('servico-apos-google') ?? undefined);
  const reservaAposLogin = useRef(sessionStorage.getItem('reserva-apos-google') === 'sim');
  useEffect(() => { const t = setTimeout(() => setBanco(carregar()), 1400); return () => clearTimeout(t); }, []);
  useEffect(() => observarSessao((s, erro) => {
    setSessao(s); setAuthErro(erro); setAuthCarregando(false);
    if (!s && erro) setTela('entrar');
    if (!s && !erro) {
      const voltouDoGoogle = sessionStorage.getItem('login-apos-google') === 'sim' || sessionStorage.getItem('reserva-apos-google') === 'sim';
      if (voltouDoGoogle) {
        setAuthErro('O Google retornou, mas a sessão não foi reconhecida. Tente novamente; se persistir, atualize a página antes de entrar.');
        setTela('entrar');
      } else setTela(t => t === 'painel' || t === 'agendar' ? 'inicio' : t);
    }
    if (s) setTela(t => {
      const querAgendar = reservaAposLogin.current || sessionStorage.getItem('reserva-apos-google') === 'sim';
      const querPainel = t === 'entrar' || sessionStorage.getItem('login-apos-google') === 'sim';
      if (!querAgendar && !querPainel) return t;
      const destino = querAgendar ? 'agendar' : 'painel';
      reservaAposLogin.current = false;
      sessionStorage.removeItem('reserva-apos-google');
      sessionStorage.removeItem('login-apos-google');
      sessionStorage.removeItem('servico-apos-google');
      return destino;
    });
  }), []);
  if (!banco) return <div className="h-screen grid place-items-center" aria-label="Carregando"><BarberPole tamanho={20}/></div>;

  const cfg = getConfig(banco);
  const entrarGoogle = async () => { setAuthErro(null); await entrarComGoogle(); };
  const sair = async () => { try { await sairDoSupabase(); } catch (e) { setAuthErro(e instanceof Error ? e.message : 'Não foi possível sair.'); } };
  return <div className="max-w-5xl mx-auto px-4 pb-24">
    <header className="flex flex-wrap items-center gap-3 py-4">
      {cfg.logo ? <img src={cfg.logo} alt="" className="size-10 rounded-full object-cover"/> : <BarberPole tamanho={5}/>}<b className="font-titulo text-xl mr-auto">{cfg.nome}</b>
      <button onClick={() => { setBanco(carregar()); setTela('inicio'); }} className="flex gap-1 p-2"><Scissors size={20}/>Início</button>
      {sessao && <button onClick={() => { setBanco(carregar()); setTela('painel'); }} className="flex gap-1 p-2"><CalendarDays size={20}/>Agenda</button>}
      {!sessao && <button onClick={() => { reservaAposLogin.current = false; sessionStorage.removeItem('reserva-apos-google'); sessionStorage.removeItem('servico-apos-google'); sessionStorage.setItem('login-apos-google', 'sim'); setAuthErro(null); setTela('entrar'); }} className="p-2">Entrar</button>}
      {sessao && <span className="text-sm text-marfim/70">{sessao.nome}</span>}
      {sessao && <button aria-label="Sair" title="Sair" onClick={() => void sair()} className="p-2"><LogOut size={20}/></button>}
    </header>
    <main key={tela + sessao?.id}>{tela === 'entrar' ? <Entrar onEntrar={entrarGoogle} erro={authErro} carregando={authCarregando}/> : tela === 'agendar' ? <Agendamento inicial={inicial} banco={banco} sessao={sessao} onFim={b => { sessionStorage.removeItem('servico-apos-google'); setBanco(b); setTela('inicio'); }}/>
      : tela === 'painel' && sessao?.perfil === 'admin' ? <Admin banco={banco} onMudar={setBanco}/>
      : tela === 'painel' && sessao?.perfil === 'barbeiro' ? <Barbeiro banco={banco} id={sessao.id} onMudar={setBanco}/>
      : tela === 'painel' && sessao ? <Painel banco={banco} sessao={sessao} onMudar={setBanco}/>
      : <Inicio banco={banco} onAgendar={id => {
        setInicial(id);
        if (sessao) setTela('agendar');
        else { reservaAposLogin.current = true; sessionStorage.removeItem('login-apos-google'); sessionStorage.setItem('reserva-apos-google', 'sim'); if (id) sessionStorage.setItem('servico-apos-google', id); else sessionStorage.removeItem('servico-apos-google'); setAuthErro(null); setTela('entrar'); }
        scrollTo(0,0);
      }}/>}</main>
    <Rodape nome={cfg.nome}/>
  </div>;
}
