import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { useToast, Vazio } from '../components/ui';
import { getConfig } from '../services/config';
import { criarReservaNoServidor, horariosDisponiveis, profissionaisParaAgendar, servicosParaAgendar, telefoneDoCliente } from '../services/booking';
import { reais } from './Inicio';
import type { Banco, Servico, Sessao } from '../types';
import type { HorarioReserva, ProfissionalReserva, ReservaCriada } from '../services/booking';

const passos = ['Serviços', 'Profissional', 'Data e horário', 'Seus dados', 'Confirmação'];
const diaISO = (date:Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const hora = (date:Date) => date.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
const digits = (value:string) => value.replace(/\D/g, '');
const formatarErro = (error:unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return 'Não foi possível consultar a agenda. Tente novamente.';
};

export function Agendamento({ banco, sessao, onFim, inicial }:{ inicial?:string; banco:Banco; sessao:Sessao|null; onFim:(b:Banco)=>void }) {
  const avisar = useToast();
  const [passo, setPasso] = useState(0);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [profissionais, setProfissionais] = useState<ProfissionalReserva[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [profId, setProfId] = useState('');
  const [dia, setDia] = useState(diaISO(new Date()));
  const [horarios, setHorarios] = useState<HorarioReserva[]>([]);
  const [escolhido, setEscolhido] = useState<HorarioReserva>();
  const [telefone, setTelefone] = useState('');
  const [reservado, setReservado] = useState<{ reserva:ReservaCriada; nomesServicos:string[]; nomeProfissional:string }>();
  const [carregandoServicos, setCarregandoServicos] = useState(true);
  const [carregandoProfissionais, setCarregandoProfissionais] = useState(false);
  const [carregandoHorarios, setCarregandoHorarios] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string|null>(null);

  useEffect(() => {
    let ativo = true;
    setCarregandoServicos(true); setErro(null);
    void Promise.all([
      servicosParaAgendar(),
      sessao?.authId ? telefoneDoCliente(sessao.authId) : Promise.resolve(''),
    ]).then(([lista, telefoneSalvo]) => {
      if (!ativo) return;
      setServicos(lista); setTelefone(telefoneSalvo);
      const nomeInicial = inicial ? banco.servicos.find(s => s.id === inicial)?.nome : undefined;
      if (nomeInicial) {
        const encontrado = lista.find(s => s.nome.localeCompare(nomeInicial, 'pt-BR', { sensitivity:'base' }) === 0);
        if (encontrado) setIds([encontrado.id]);
      }
    }).catch(e => { if (ativo) setErro(formatarErro(e)); })
      .finally(() => { if (ativo) setCarregandoServicos(false); });
    return () => { ativo = false; };
  }, [banco.servicos, inicial, sessao?.authId]);

  useEffect(() => {
    if (passo !== 1 || ids.length === 0) { setProfissionais([]); return; }
    let ativo = true;
    setCarregandoProfissionais(true); setErro(null);
    void profissionaisParaAgendar(ids).then(lista => { if (ativo) setProfissionais(lista); })
      .catch(e => { if (ativo) setErro(formatarErro(e)); })
      .finally(() => { if (ativo) setCarregandoProfissionais(false); });
    return () => { ativo = false; };
  }, [ids, passo]);

  useEffect(() => {
    if (passo !== 2 || ids.length === 0) { setHorarios([]); return; }
    let ativo = true;
    setCarregandoHorarios(true); setErro(null);
    void horariosDisponiveis(ids, dia, profId || undefined).then(lista => { if (ativo) setHorarios(lista); })
      .catch(e => { if (ativo) setErro(formatarErro(e)); })
      .finally(() => { if (ativo) setCarregandoHorarios(false); });
    return () => { ativo = false; };
  }, [dia, ids, passo, profId]);

  const servicosSelecionados = servicos.filter(s => ids.includes(s.id));
  const profissionalSelecionado = profissionais.find(p => p.id === escolhido?.profissionalId);
  const dias = Array.from({ length:14 }, (_, index) => { const date = new Date(); date.setDate(date.getDate()+index); return date; });
  const valido = [ids.length > 0, true, !!escolhido, [10, 11].includes(digits(telefone).length), true][passo];
  const opcao = (ativo:boolean) => `cartao text-left rounded-2xl p-4 border-2 bg-painel ${ativo ? 'border-ambar' : 'border-transparent'}`;

  const confirmar = async () => {
    if (!escolhido) return;
    setSalvando(true); setErro(null);
    try {
      const reserva = await criarReservaNoServidor({
        serviceIds:ids,
        professionalId:escolhido.profissionalId,
        startsAt:escolhido.inicio,
        phone:telefone,
      });
      setReservado({
        reserva,
        nomesServicos:servicosSelecionados.map(s => s.nome),
        nomeProfissional:profissionalSelecionado?.nome ?? 'profissional',
      });
      avisar('Agendamento confirmado no servidor.');
    } catch (e) {
      const mensagem = formatarErro(e);
      setErro(mensagem);
      if (mensagem.toLocaleLowerCase().includes('horário')) {
        setEscolhido(undefined); setPasso(2);
      }
    } finally { setSalvando(false); }
  };

  if (reservado) {
    const inicio = new Date(reservado.reserva.inicio);
    const texto = `Olá! Quero confirmar o agendamento ${reservado.reserva.protocolo}: ${reservado.nomesServicos.join(' + ')} com ${reservado.nomeProfissional}, ${inicio.toLocaleDateString('pt-BR')} às ${hora(inicio)}.`;
    const whatsapp = digits(getConfig(banco).whatsapp);
    return <section className="entrar text-center py-10">
      <h1 className="font-titulo font-extrabold text-3xl">Horário reservado</h1>
      <p className="my-4">Protocolo <strong className="text-ambar">{reservado.reserva.protocolo}</strong></p>
      {whatsapp && <a className="inline-block rounded-full bg-ambar text-fundo font-semibold px-6 py-3" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`}>Enviar pelo WhatsApp</a>}
      <button className="block mx-auto mt-4 underline" onClick={() => onFim(banco)}>Voltar ao início</button>
    </section>;
  }

  return <section>
    <div className="h-1.5 bg-painel rounded-full"><div className="h-full bg-ambar rounded-full transition-all duration-500" style={{ width:`${(passo+1)*20}%` }}/></div>
    <p className="text-marfim/60 mt-3">Passo {passo+1} de 5</p>
    <h1 className="font-titulo font-extrabold text-3xl mb-4">{passos[passo]}</h1>
    {erro && <p role="alert" className="mb-3 text-ambar">{erro}</p>}

    <div className="entrar">
      {passo === 0 && (carregandoServicos ? <p>Carregando serviços…</p> : servicos.length === 0 ? <Vazio texto="Não há serviços ativos para agendar."/> :
        <div className="grid gap-3 sm:grid-cols-2">{servicos.map(s => <button key={s.id} aria-pressed={ids.includes(s.id)} className={opcao(ids.includes(s.id))}
          onClick={() => { setIds(current => current.includes(s.id) ? current.filter(i => i !== s.id) : [...current, s.id]); setProfId(''); setEscolhido(undefined); }}>
          <strong>{s.nome}</strong><p className="text-marfim/60">{s.duracao} min, {reais(s.preco)}</p></button>)}</div>)}

      {passo === 1 && (carregandoProfissionais ? <p>Buscando profissionais…</p> : profissionais.length === 0 ? <Vazio texto="Ainda não há profissionais reais cadastrados na agenda do banco."/> :
        <div className="grid gap-3 sm:grid-cols-2">
          <button className={opcao(!profId)} onClick={() => { setProfId(''); setEscolhido(undefined); }}><strong>Sem preferência</strong><p className="text-marfim/60">Mais horários disponíveis</p></button>
          {profissionais.map(p => <button key={p.id} className={opcao(profId === p.id)} onClick={() => { setProfId(p.id); setEscolhido(undefined); }}>
            {p.foto && <img src={p.foto} alt="" className="size-14 rounded-full float-left mr-3"/>}<strong>{p.nome}</strong><p className="text-marfim/60">{p.especialidades}</p>
          </button>)}
        </div>)}

      {passo === 2 && <div>
        <div className="flex gap-2 overflow-x-auto pb-2">{dias.map(date => <button key={diaISO(date)} onClick={() => { setDia(diaISO(date)); setEscolhido(undefined); }}
          className={`shrink-0 rounded-xl px-4 py-2 ${diaISO(date) === dia ? 'bg-ambar text-fundo' : 'bg-painel'}`}><CalendarDays size={14} className="inline mr-1"/>{date.toLocaleDateString('pt-BR',{ weekday:'short', day:'2-digit', month:'2-digit' })}</button>)}</div>
        {carregandoHorarios ? <p className="mt-3">Consultando disponibilidade no servidor…</p> : horarios.length === 0 ? <Vazio texto="Sem horários livres neste dia. Escolha outra data."/> :
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 mt-3">{horarios.map(slot => {
            const inicio = new Date(slot.inicio);
            const ativo = escolhido?.inicio === slot.inicio && escolhido.profissionalId === slot.profissionalId;
            return <button key={`${slot.profissionalId}-${slot.inicio}`} onClick={() => setEscolhido(slot)} className={`rounded-lg py-2 transition active:scale-95 ${ativo ? 'bg-ambar text-fundo' : 'bg-painel hover:bg-ambar/30'}`}>{hora(inicio)}</button>;
          })}</div>}
      </div>}

      {passo === 3 && <div className="grid gap-3 max-w-md">
        <p>Cliente: <strong>{sessao?.nome}</strong></p>
        <label>WhatsApp com DDD<input type="tel" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(79) 90000-0000" className="w-full mt-1 rounded-lg bg-painel p-3"/></label>
      </div>}

      {passo === 4 && escolhido && <div className="rounded-2xl bg-painel p-5 space-y-2">
        <p>{servicosSelecionados.map(s => s.nome).join(' + ')} com {profissionalSelecionado?.nome}</p>
        <p>{new Date(escolhido.inicio).toLocaleDateString('pt-BR',{ dateStyle:'full' })} às {hora(new Date(escolhido.inicio))}</p>
        <p>{sessao?.nome}, {telefone}</p>
        <p>Total calculado pelo servidor: <strong>{reais(escolhido.total)}</strong></p>
      </div>}
    </div>

    <footer className="flex flex-wrap items-center gap-3 mt-6">
      {escolhido && <strong className="mr-auto">{escolhido.duracao} min, <span className="text-ambar">{reais(escolhido.total)}</span></strong>}
      {passo > 0 && <button className="px-4 py-3" disabled={salvando} onClick={() => { setErro(null); setPasso(passo-1); }}>Voltar</button>}
      <button disabled={!valido || carregandoServicos || carregandoProfissionais || carregandoHorarios || salvando}
        onClick={() => passo === 4 ? void confirmar() : (setErro(null), setPasso(passo+1))}
        className="rounded-full bg-ambar text-fundo font-semibold px-6 py-3 disabled:opacity-40">
        {salvando ? 'Confirmando no servidor…' : passo === 4 ? 'Confirmar agendamento' : 'Continuar'}
      </button>
    </footer>
  </section>;
}
