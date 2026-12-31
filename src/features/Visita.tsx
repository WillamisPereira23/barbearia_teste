import { ChevronDown, MapPin, Clock, Check } from 'lucide-react';
import { getConfig } from '../services/config';
import type { Banco } from '../types';

const duvidas = [
  ['Como faço meu agendamento?','Toque em "Agendar horário", escolha serviços, barbeiro, data e horário, informe nome e WhatsApp e confirme.'],
  ['Meu horário fica confirmado na hora?','O horário fica reservado na hora, com status pendente até a barbearia confirmar.'],
  ['Posso escolher o profissional?','Sim. Escolha um barbeiro ou marque "Sem preferência".'],
  ['Como sei o valor e a duração?','Eles aparecem ao selecionar os serviços e podem variar conforme o barbeiro.'],
  ['Como altero ou cancelo minha solicitação?','Em "Agenda", respeitando a antecedência mínima da barbearia.'],
];
const vantagens = ['Agendamento fácil','Escolha de serviço e profissional','Horários disponíveis online','Protocolo da solicitação','Clube de vantagens'];
const botao = 'inline-block rounded-lg bg-gradient-to-r from-amber-300 to-amber-500 text-fundo font-semibold uppercase text-sm px-5 py-3 transition hover:scale-105';

export function Visita({ banco, onAgendar }:{ banco:Banco; onAgendar:()=>void }) {
  const barbearia = getConfig(banco);
  const nomes = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
  const fechados = nomes.filter((_,i) => !barbearia.dias.includes(i));
  const horarios = [`Aberto das ${barbearia.abre} às ${barbearia.fecha}`, fechados.length ? `Fechado: ${fechados.join(', ')}` : 'Aberto todos os dias'];
  const completo = [barbearia.endereco, barbearia.cidade].filter(Boolean).join(', ');
  const q = encodeURIComponent(barbearia.cidade ? completo : 'São Paulo');
  return <>
    <section aria-label="Dúvidas" className="mt-20 grid gap-8 md:grid-cols-[2fr_3fr]">
      <div><p className="text-ambar text-sm font-semibold uppercase">Antes da sua visita</p>
        <h2 className="font-destaque text-5xl sm:text-6xl">Sem dúvidas. Só estilo.</h2>
        <div className="flex items-center gap-2 mt-3 text-ambar"><span className="h-px flex-1 bg-gradient-to-r from-marfim/50 to-transparent"/>✂</div></div>
      <div>{duvidas.map(([p,r]) => <details key={p} name="duvidas" className="group border-b border-marfim/10">
        <summary className="flex justify-between gap-3 py-5 font-semibold cursor-pointer list-none">{p}<ChevronDown className="shrink-0 transition-transform group-open:rotate-180"/></summary>
        <p className="entrar pb-5 text-marfim/60">{r}</p></details>)}</div>
    </section>
    <section aria-label="Endereço e mapa" className="mt-16 grid gap-8 md:grid-cols-[3fr_2fr]">
      <div className="rounded-3xl overflow-hidden border border-ambar/20 bg-painel">
        <div className="p-6 space-y-2">
          <h2 className="font-destaque text-3xl">Venha nos visitar</h2>
          <address className="not-italic flex gap-2"><MapPin className="text-ambar shrink-0" size={20}/><span>{barbearia.endereco}<small className="block text-marfim/60">{barbearia.cidade || 'Cidade e UF a confirmar'}</small></span></address>
          {horarios.map(h => <p key={h} className="flex gap-2"><Clock className="text-ambar shrink-0" size={20}/>{h}</p>)}
          <a className={`${botao} !mt-4`} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(completo)}`}>Como chegar</a>
        </div>
        <div className="relative">
          <iframe title="Mapa" loading="lazy" className="w-full h-72 grayscale invert-[.9] contrast-90" src={`https://www.google.com/maps?q=${q}&output=embed`}/>
          {!barbearia.cidade && <span className="absolute top-3 left-3 rounded bg-fundo px-3 py-2 text-sm font-semibold">Mapa ilustrativo: São Paulo</span>}
        </div>
      </div>
      <div className="self-center">
        <h2 className="font-destaque text-3xl mb-4">Sua barbearia na palma da mão</h2>
        <ul className="space-y-2 mb-6">{vantagens.map(v => <li key={v} className="flex gap-2"><Check className="text-ambar" size={20}/>{v}</li>)}</ul>
        <button className={botao} onClick={onAgendar}>Agendar pelo celular</button>
      </div>
    </section>
  </>;
}
