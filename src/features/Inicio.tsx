import { imagens } from '../data/imagens';
import { VitrineServicos } from './Servicos.home';
import { VitrinePacotes } from './Pacotes.home';
import { Visita } from './Visita';
import type { Banco } from '../types';
export const reais = (c:number) => (c/100).toLocaleString('pt-BR', { style:'currency', currency:'BRL' });

export function Inicio({ banco, onAgendar }:{ banco:Banco; onAgendar:(id?:string)=>void }) {
  return <>
    <section className="entrar relative overflow-hidden rounded-3xl bg-painel bg-cover bg-center min-h-80 flex items-end"
      style={{ backgroundImage:`linear-gradient(0deg,#17191cf2,#17191c40),url(${imagens.capa})` }}>
      <div className="p-6 sm:p-10">
        <h1 className="font-titulo font-extrabold text-4xl sm:text-6xl max-w-xl leading-none">Seu horário, sem fila de espera.</h1>
        <button onClick={() => onAgendar()} className="mt-6 rounded-full bg-ambar text-fundo font-semibold px-6 py-3 transition hover:scale-105 active:scale-95">Agendar horário</button>
      </div>
    </section>
    <h2 className="font-titulo text-2xl mt-10 mb-3">Serviços</h2>
    <VitrineServicos servicos={banco.servicos.filter(s => s.ativo)} onAgendar={onAgendar}/>
    <h2 className="font-titulo text-2xl mt-10 mb-3">Barbeiros</h2>
    <div className="grid gap-4 sm:grid-cols-3">{banco.profissionais.filter(p => p.ativo).map((p,i) => <article key={p.id} style={{ animationDelay:`${i*100}ms` }} className="entrar">
      <div className="cartao rounded-2xl bg-painel p-5"><img src={p.foto} alt={p.nome} className="size-20 rounded-full mb-3"/>
      <h3 className="font-titulo text-xl">{p.nome}</h3><p className="text-marfim/60">{p.especialidades}</p></div></article>)}</div>
    <VitrinePacotes pacotes={banco.pacotes.filter(p => p.ativo)} onAgendar={() => onAgendar()}/>
    <Visita banco={banco} onAgendar={() => onAgendar()}/>
  </>;
}
