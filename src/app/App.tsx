import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Scissors, CalendarDays, LogOut } from 'lucide-react';
import { entrarComGoogle, observarSessao, sairDoSupabase } from '../services/auth';
import { carregarCatalogoPublicoNoSupabase } from '../services/public-data';
import { BarberPole } from '../components/BarberPole';
import { Rodape } from '../components/Rodape';
import { getConfig } from '../services/config';
import type { Banco, Sessao } from '../types';

const Entrar = lazy(() => import('../features/Entrar').then(m => ({ default:m.Entrar })));
const Inicio = lazy(() => import('../features/Inicio').then(m => ({ default:m.Inicio })));
const Agendamento = lazy(() => import('../features/Agendamento').then(m => ({ default:m.Agendamento })));
const Barbeiro = lazy(() => import('../features/Barbeiro').then(m => ({ default:m.Barbeiro })));
const Admin = lazy(() => import('../features/Admin').then(m => ({ default:m.Admin })));
const Painel = lazy(() => import('../features/Painel').then(m => ({ default:m.Painel })));

export default function App() {
  const [banco, setBanco] = useState<Banco|null>(null);
  const [erroBanco, setErroBanco] = useState<string|null>(null);
  const [carregandoBanco, setCarregandoBanco] = useState(true);
  const [sessao, setSessao] = useState<Sessao|null>(null);
  const [authCarregando, setAuthCarregando] = useState(true);
  const [authErro, setAuthErro] = useState<string|null>(null);
  const [tela, setTela] = useState<'inicio'|'painel'|'agendar'|'entrar'>('inicio');
  const [inicial, setInicial] = useState<string|undefined>(() => sessionStorage.getItem('servico-apos-google') ?? undefined);
  const reservaAposLogin = useRef(sessionStorage.getItem('reserva-apos-google') === 'sim');
  const atualizarCatalogo = useCallback(async () => {
    setCarregandoBanco(true);
    setErroBanco(null);
    try {
      setBanco(await carregarCatalogoPublicoNoSupabase());
    } catch (e) {
      setErroBanco(e instanceof Error ? e.message : 'NÃ£o foi possÃ­vel carregar os dados da barbearia.');
    } finally {
      setCarregandoBanco(false);
    }
  }, []);
  useEffect(() => { void atualizarCatalogo(); }, [atualizarCatalogo]);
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
  if (!banco) return <div className="h-screen grid place-items-center p-6 text-center" aria-live="polite">
    {carregandoBanco ? <BarberPole tamanho={20}/> : <section className="max-w-lg"><h1 className="font-titulo text-2xl">NÃ£o foi possÃ­vel carregar a barbearia</h1><p role="alert" className="my-4 text-ambar">{erroBanco}</p><button className="rounded-full bg-ambar px-5 py-3 font-semibold text-fundo" onClick={() => void atualizarCatalogo()}>Tentar novamente</button></section>}
  </div>;

  const cfg = getConfig(banco);
  const entrarGoogle = async () => { setAuthErro(null); await entrarComGoogle(); };
  const sair = async () => { try { await sairDoSupabase(); } catch (e) { setAuthErro(e instanceof Error ? e.message : 'Não foi possível sair.'); } };
  return <div className="max-w-5xl mx-auto px-4 pb-24">
    <header className="sticky top-0 z-40 -mx-4 flex flex-wrap items-center gap-3 border-b border-marfim/10 bg-fundo/95 px-4 py-4 backdrop-blur">
      {cfg.logo ? <img src={cfg.logo} alt="" className="size-10 rounded-full object-cover"/> : <BarberPole tamanho={5}/>}<b className="font-titulo text-xl mr-auto">{cfg.nome}</b>
      <button disabled={carregandoBanco} onClick={() => { void atualizarCatalogo(); setTela('inicio'); }} className="flex gap-1 p-2 disabled:opacity-50"><Scissors size={20}/>Início</button>
      {sessao && <button onClick={() => setTela('painel')} className="flex gap-1 p-2"><CalendarDays size={20}/>Agenda</button>}
      {!sessao && <button onClick={() => { reservaAposLogin.current = false; sessionStorage.removeItem('reserva-apos-google'); sessionStorage.removeItem('servico-apos-google'); sessionStorage.setItem('login-apos-google', 'sim'); setAuthErro(null); setTela('entrar'); }} className="p-2">Entrar</button>}
      {sessao && <span className="text-sm text-marfim/70">{sessao.nome}</span>}
      {sessao && <button aria-label="Sair" title="Sair" onClick={() => void sair()} className="p-2"><LogOut size={20}/></button>}
    </header>
    {erroBanco && <p role="alert" className="mb-3 rounded-lg border border-ambar/40 bg-painel p-3 text-ambar">NÃ£o foi possÃ­vel atualizar os dados da barbearia: {erroBanco}</p>}
    <main key={tela + sessao?.id}><Suspense fallback={<section className="entrar py-8" aria-live="polite">Carregando tela…</section>}>{tela === 'entrar' ? <Entrar onEntrar={entrarGoogle} erro={authErro} carregando={authCarregando}/> : tela === 'agendar' ? <Agendamento inicial={inicial} banco={banco} sessao={sessao} onFim={b => { sessionStorage.removeItem('servico-apos-google'); setBanco(b); setTela('inicio'); }}/>
      : tela === 'painel' && sessao?.perfil === 'admin' ? <Admin banco={banco} onMudar={setBanco}/>
      : tela === 'painel' && sessao?.perfil === 'barbeiro' ? <Barbeiro banco={banco} id={sessao.id} onMudar={setBanco}/>
      : tela === 'painel' && sessao ? <Painel banco={banco} sessao={sessao} onMudar={setBanco}/>
      : <Inicio banco={banco} onAgendar={id => {
        setInicial(id);
        if (sessao) setTela('agendar');
        else { reservaAposLogin.current = true; sessionStorage.removeItem('login-apos-google'); sessionStorage.setItem('reserva-apos-google', 'sim'); if (id) sessionStorage.setItem('servico-apos-google', id); else sessionStorage.removeItem('servico-apos-google'); setAuthErro(null); setTela('entrar'); }
        scrollTo(0,0);
      }}/>}</Suspense></main>
    <Rodape nome={cfg.nome}/>
  </div>;
}
