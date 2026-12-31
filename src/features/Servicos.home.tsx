import { Scissors, Sparkles, Droplets, Brush, Clock, ArrowUpRight } from 'lucide-react';
import corte from '../../assets/Corte.webp';
import barba from '../../assets/Barba.webp';
import sobrancelha from '../../assets/Sobrancelha.webp';
import pigmentacao from '../../assets/Pigmentaçã.webp';
import hidratacao from '../../assets/Hidratação.webp';
import corteInfantil from '../../assets/Corte infantil.webp';
import { reais } from './Inicio';
import type { Servico } from '../types';

const icones:Record<string, typeof Scissors> = { Cabelo:Scissors, Barba:Brush, Tratamento:Droplets };
const imagensPorServico = [
  ['corte infantil', corteInfantil],
  ['sobrancelha', sobrancelha],
  ['pigment', pigmentacao],
  ['hidrata', hidratacao],
  ['barba', barba],
  ['corte', corte],
] as const;

export function VitrineServicos({ servicos, onAgendar }:{ servicos:Servico[]; onAgendar:(id:string)=>void }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{servicos.map((s,i) => {
    const Icone = icones[s.categoria] ?? Sparkles;
    const nomeNormalizado = s.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const imagem = imagensPorServico.find(([termo]) => nomeNormalizado.includes(termo))?.[1];
    return <div key={s.id} className="entrar" style={{ animationDelay:`${i*80}ms` }}>
      <button onClick={() => onAgendar(s.id)} className="cartao group relative flex min-h-80 w-full flex-col items-start overflow-hidden rounded-3xl border border-marfim/10 bg-gradient-to-br from-painel to-fundo text-left hover:border-ambar/60">
        {imagem ? <img src={imagem} alt="" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105"/> : <Icone aria-hidden className="absolute -bottom-6 -right-4 size-40 text-ambar/10 transition-transform duration-500 group-hover:-rotate-12"/>}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-fundo via-fundo/65 to-fundo/10"/>
        <span className="relative z-10 flex w-full items-center justify-between p-5">
          <span className="inline-grid size-12 place-items-center rounded-2xl bg-fundo/65 text-ambar backdrop-blur-sm"><Icone size={22}/></span>
          <ArrowUpRight aria-hidden className="text-marfim/70 transition group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-ambar"/>
        </span>
        <span className="relative z-10 mt-auto block w-full p-5 pt-12">
          <span className="block font-titulo text-xl">{s.nome}</span>
          <span className="mt-1 flex items-center gap-1 text-sm text-marfim/75"><Clock size={14}/>{s.duracao} min</span>
          <span className="mt-3 block font-titulo text-3xl text-ambar">{reais(s.preco)}</span>
          <span className="mt-1 block text-sm text-marfim/75">Agendar este serviço</span>
        </span>
      </button>
    </div>;
  })}</div>;
}
