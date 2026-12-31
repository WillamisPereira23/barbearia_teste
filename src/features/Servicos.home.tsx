import { Scissors, Sparkles, Droplets, Brush, Clock, ArrowUpRight } from 'lucide-react';
import { reais } from './Inicio';
import type { Servico } from '../types';
const icones:Record<string, typeof Scissors> = { Cabelo:Scissors, Barba:Brush, Tratamento:Droplets };

export function VitrineServicos({ servicos, onAgendar }:{ servicos:Servico[]; onAgendar:(id:string)=>void }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{servicos.map((s,i) => { const Icone = icones[s.categoria] ?? Sparkles;
    return <div key={s.id} className="entrar" style={{ animationDelay:`${i*80}ms` }}>
      <button onClick={() => onAgendar(s.id)} className="cartao group relative w-full h-full overflow-hidden text-left rounded-3xl border border-marfim/10 bg-gradient-to-br from-painel to-fundo p-6 hover:border-ambar/60">
        <span className="absolute -top-16 -right-16 size-40 rounded-full bg-ambar/20 blur-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"/>
        <Icone aria-hidden className="absolute -bottom-6 -right-4 size-28 text-marfim/5 transition-transform duration-500 group-hover:-rotate-12"/>
        <span className="inline-grid place-items-center size-12 rounded-2xl bg-ambar/15 text-ambar"><Icone size={22}/></span>
        <ArrowUpRight aria-hidden className="float-right text-marfim/40 transition group-hover:text-ambar group-hover:translate-x-1 group-hover:-translate-y-1"/>
        <h3 className="font-titulo text-xl mt-5">{s.nome}</h3>
        <p className="flex items-center gap-1 text-marfim/60 text-sm"><Clock size={14}/>{s.duracao} min</p>
        <p className="font-titulo text-3xl text-ambar mt-4">{reais(s.preco)}</p>
        <span className="text-sm text-marfim/60">Agendar este serviço</span>
      </button></div>; })}</div>;
}
