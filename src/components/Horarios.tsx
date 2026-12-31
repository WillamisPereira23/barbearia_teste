import { useEffect, useState } from 'react';
import { horariosDisponiveis } from '../services/booking';
import { Vazio } from './ui';

const diaISO = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const hora = (d:Date) => d.toLocaleTimeString('pt-BR',{ hour:'2-digit', minute:'2-digit' });

export function Horarios(p:{ profId:string; servicoIds:string[]; escolhido?:Date; onEscolher:(inicio:Date, profId:string)=>void }) {
  const [dia, setDia] = useState(diaISO(new Date()));
  const [lista, setLista] = useState<{ inicio:Date; profissionalId:string }[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string>();
  const dias = Array.from({ length:14 }, (_,i) => { const d = new Date(); d.setDate(d.getDate()+i); return d; });

  useEffect(() => {
    let ativo = true;
    setCarregando(true); setErro(undefined);
    void horariosDisponiveis(p.servicoIds, dia, p.profId).then(slots => {
      if (ativo) setLista(slots.map(slot => ({ inicio:new Date(slot.inicio), profissionalId:slot.profissionalId })));
    }).catch(e => {
      if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível consultar os horários.');
    }).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [dia, p.profId, p.servicoIds]);

  return <div>
    <div className="flex gap-2 overflow-x-auto pb-2">{dias.map(d => <button key={diaISO(d)} onClick={() => setDia(diaISO(d))}
      className={`shrink-0 rounded-xl px-4 py-2 ${diaISO(d) === dia ? 'bg-ambar text-fundo' : 'bg-painel'}`}>{d.toLocaleDateString('pt-BR',{ weekday:'short', day:'2-digit', month:'2-digit' })}</button>)}</div>
    {erro ? <p role="alert" className="mt-3 text-ambar">{erro}</p> : carregando ? <p className="mt-3">Consultando horários no servidor…</p> : !lista.length ? <Vazio texto="Sem horários livres neste dia. Escolha outra data." /> :
    <div key={dia} className="entrar grid grid-cols-4 sm:grid-cols-8 gap-2 mt-3">{lista.map(h => <button key={`${h.profissionalId}-${h.inicio.getTime()}`} onClick={() => p.onEscolher(h.inicio, h.profissionalId)}
      className={`rounded-lg py-2 transition active:scale-95 ${p.escolhido?.getTime() === h.inicio.getTime() ? 'bg-ambar text-fundo' : 'bg-painel hover:bg-ambar/30'}`}>{hora(h.inicio)}</button>)}</div>}
  </div>;
}
