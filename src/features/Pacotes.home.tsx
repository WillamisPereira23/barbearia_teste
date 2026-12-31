import { ArrowUpRight, Check } from 'lucide-react';
import { reais } from './Inicio';
import type { PacotePopular } from '../types';

export function VitrinePacotes({ pacotes, onAgendar }:{ pacotes:PacotePopular[]; onAgendar:()=>void }) {
  return <section aria-labelledby="pacotes-populares" className="mt-12">
    <h2 id="pacotes-populares" className="mb-2 font-titulo text-2xl">Pacotes populares</h2>
    <p className="mb-4 text-sm text-marfim/60">Combinações especiais para sua próxima visita. Confira os serviços e horários na agenda.</p>
    {!pacotes.length ? <p className="rounded-2xl border border-marfim/10 bg-painel p-5 text-marfim/60">Novos pacotes serão publicados aqui em breve.</p> :
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pacotes.filter(p => p.ativo).map(p => <article key={p.id} className={`relative flex min-h-72 flex-col rounded-2xl border bg-painel p-5 ${p.popular ? 'border-ambar shadow-[0_0_24px_rgba(242,174,57,0.12)]' : 'border-marfim/10'}`}>
        {p.popular && <span className="absolute -top-3 right-4 rounded-full bg-ambar px-3 py-1 text-xs font-bold uppercase text-fundo">Mais popular</span>}
        <h3 className="font-titulo text-xl font-bold">{p.nome}</h3>
        <p className="mt-2 font-titulo text-3xl font-extrabold text-ambar">{reais(p.preco)}</p>
        <ul className="mt-4 space-y-2 text-sm text-marfim/85">{p.itens.map((item,i) => <li key={`${p.id}-${i}`} className="flex items-start gap-2"><Check aria-hidden size={17} className="mt-0.5 shrink-0 text-ambar"/>{item}</li>)}</ul>
        <button onClick={onAgendar} className={`mt-auto flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition hover:scale-[1.02] ${p.popular ? 'bg-ambar text-fundo' : 'border border-marfim/20 hover:border-ambar/60'}`}>
          Ver horários <ArrowUpRight aria-hidden size={16}/>
        </button>
      </article>)}</div>}
  </section>;
}
