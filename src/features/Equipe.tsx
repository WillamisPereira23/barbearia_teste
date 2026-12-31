import { useState } from 'react';
import { salvarProfissionalNoSupabase } from '../services/admin-data';
import { turno } from '../services/agenda';
import { useToast } from '../components/ui';
import { campo, botao } from './Servicos';
import type { Banco, Profissional, Turno } from '../types';
const dias = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const padrao:Turno = { inicio:'09:00', fim:'19:00', pausaIni:'12:00', pausaFim:'13:00' };

export function Equipe({ banco, onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [p, setP] = useState<Profissional>();
  const [salvando, setSalvando] = useState(false);
  const [bl, setBl] = useState({ inicio:'', fim:'', motivo:'' });
  const editar = (x:Profissional) => setP({ ...x, semana:dias.map((_,i) => turno(x,i)) });
  const set = (v:Partial<Profissional>) => setP({ ...p!, ...v });
  const gravar = async () => {
    if (!p!.nome.trim() || p!.comissao < 0 || p!.comissao > 100) return avisar('Informe o nome e uma comissão de 0 a 100.');
    if (p!.semana!.some(t => t && (t.inicio >= t.fim || (t.pausaIni && t.pausaIni >= t.pausaFim)))) return avisar('Revise os horários: o fim deve vir depois do início.');
    setSalvando(true); try { onMudar(await salvarProfissionalNoSupabase(p!)); setP(undefined); avisar("Profissional salvo no Supabase."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao salvar profissional."); } finally { setSalvando(false); }
  };
  const bloquear = () => {
    if (!bl.inicio || !bl.fim || bl.inicio >= bl.fim) return avisar('Informe início e fim do bloqueio.');
    const n = banco.agendamentos.filter(a => a.profissionalId === p!.id && ['pendente','confirmado'].includes(a.status) && new Date(a.inicio) >= new Date(bl.inicio) && new Date(a.inicio) < new Date(bl.fim)).length;
    set({ bloqueios:[...(p!.bloqueios ?? []), { id:`b${Date.now()}`, ...bl }] });
    avisar(n ? `Atenção: ${n} agendamento(s) no período precisam ser remarcados.` : 'Bloqueio adicionado. Salve para aplicar.');
  };
  const texto = (rotulo:string, k:'nome'|'foto'|'especialidades'|'bio'|'telefone'|'email') => <label className="grid">{rotulo}<input className={campo} value={p![k] ?? ''} onChange={e => set({ [k]:e.target.value })}/></label>;

  if (!p) return <>
    <div className="flex justify-between mb-4"><h1 className="font-titulo font-extrabold text-3xl">Equipe</h1>
      <button className={botao} onClick={() => editar({ id:crypto.randomUUID(), nome:'', foto:'', especialidades:'', comissao:40, ativo:true, servicos:banco.servicos.map(s => s.id), jornada:{ dias:[1,2,3,4,5,6], inicio:'09:00', fim:'19:00', pausa:['12:00','13:00'] } })}>Novo profissional</button></div>
    <ul>{banco.profissionais.map(x => <li key={x.id} className="flex justify-between py-3 border-b border-marfim/10"><span>{x.nome}, comissão {x.comissao}%{!x.ativo && ' (inativo)'}</span><button className="underline" onClick={() => editar(x)}>Editar</button></li>)}</ul>
  </>;

  return <div className="entrar grid gap-3">
    <div className="grid gap-3 sm:grid-cols-2">{texto('Nome','nome')}{texto('Link da foto','foto')}{texto('Especialidades','especialidades')}{texto('Bio','bio')}{texto('Telefone','telefone')}{texto('E-mail','email')}
      <label className="grid">Comissão (%)<input type="number" className={campo} value={p.comissao} onChange={e => set({ comissao:Number(e.target.value) })}/></label>
      <label className="flex gap-2 items-center"><input type="checkbox" checked={p.ativo} onChange={e => set({ ativo:e.target.checked })}/>Ativo</label></div>
    <h2 className="font-titulo text-xl">Serviços que realiza</h2>
    <p className="text-marfim/60">Deixe preço e duração vazios para usar o padrão.</p>
    {banco.servicos.map(s => { const faz = p.servicos.includes(s.id), a = p.ajustes?.[s.id];
      const ajustar = (k:'preco'|'duracao', v:number|undefined) => set({ ajustes:{ ...p.ajustes, [s.id]:{ ...a, [k]:v } } });
      return <div key={s.id} className="flex flex-wrap gap-2 items-center">
        <label className="w-40 flex gap-2"><input type="checkbox" checked={faz} onChange={() => set({ servicos:faz ? p.servicos.filter(i => i !== s.id) : [...p.servicos, s.id] })}/>{s.nome}</label>
        {faz && <><input aria-label={`Preço de ${s.nome}`} type="number" min="1" placeholder={`R$ ${s.preco/100}`} className={`${campo} w-28`} value={a?.preco ? a.preco/100 : ''} onChange={e => ajustar('preco', Math.round(Number(e.target.value)*100) || undefined)}/>
        <input aria-label={`Duração de ${s.nome}`} type="number" min="5" placeholder={`${s.duracao} min`} className={`${campo} w-28`} value={a?.duracao ?? ''} onChange={e => ajustar('duracao', Number(e.target.value) || undefined)}/></>}
      </div>; })}
    <h2 className="font-titulo text-xl">Horários (início, fim, pausa de/até)</h2>
    {p.semana!.map((t,i) => { const mudar = (v:Turno|null) => set({ semana:p.semana!.map((x,j) => j === i ? v : x) });
      return <div key={i} className="flex flex-wrap gap-2 items-center"><label className="w-28 flex gap-2"><input type="checkbox" checked={!!t} onChange={() => mudar(t ? null : padrao)}/>{dias[i]}</label>
        {t && (['inicio','fim','pausaIni','pausaFim'] as const).map(k => <input key={k} aria-label={`${dias[i]} ${k}`} type="time" className={campo} value={t[k]} onChange={e => mudar({ ...t, [k]:e.target.value })}/>)}</div>; })}
    <h2 className="font-titulo text-xl">Folgas, férias e compromissos</h2>
    {p.bloqueios?.map(b => <p key={b.id}>{new Date(b.inicio).toLocaleString('pt-BR')} a {new Date(b.fim).toLocaleString('pt-BR')} {b.motivo} <button className="underline" onClick={() => set({ bloqueios:p.bloqueios!.filter(x => x.id !== b.id) })}>Remover</button></p>)}
    <div className="flex flex-wrap gap-2">
      <input aria-label="Início do bloqueio" type="datetime-local" className={campo} value={bl.inicio} onChange={e => setBl({ ...bl, inicio:e.target.value })}/>
      <input aria-label="Fim do bloqueio" type="datetime-local" className={campo} value={bl.fim} onChange={e => setBl({ ...bl, fim:e.target.value })}/>
      <input aria-label="Motivo" placeholder="Motivo" className={campo} value={bl.motivo} onChange={e => setBl({ ...bl, motivo:e.target.value })}/>
      <button className="underline" onClick={bloquear}>Adicionar bloqueio</button></div>
    <div className="flex justify-end gap-3"><button onClick={() => setP(undefined)}>Voltar sem salvar</button><button className={botao} disabled={salvando} onClick={() => void gravar()}>Salvar</button></div>
  </div>;
}
