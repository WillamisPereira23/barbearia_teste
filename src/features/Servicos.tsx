import { useState } from 'react';
import { excluirServicoNoSupabase, salvarServicoNoSupabase } from '../services/admin-data';
import { useToast } from '../components/ui';
import { reais } from './Inicio';
import type { Banco, Servico } from '../types';
export const campo = 'rounded-lg bg-fundo border border-marfim/20 p-2';
export const botao = 'rounded-full bg-ambar text-fundo font-semibold px-5 py-2 active:scale-95';

export function Servicos({ banco, onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [s, setS] = useState<Servico>();
  const [apagar, setApagar] = useState('');
  const [salvando, setSalvando] = useState(false);
  const gravar = async () => {
    if (!s!.nome.trim() || !(s!.preco > 0) || !(s!.duracao > 0)) return avisar('Informe nome, preço e duração.');
    setSalvando(true); try { onMudar(await salvarServicoNoSupabase(s!)); setS(undefined); avisar("Servico salvo no Supabase."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao salvar servico."); } finally { setSalvando(false); }
  };
  return <>
    <div className="flex justify-between items-center mb-4"><h1 className="font-titulo font-extrabold text-3xl">Serviços</h1>
      <button className={botao} onClick={() => setS({ id:crypto.randomUUID(), nome:'', categoria:'', preco:0, duracao:30, ativo:true })}>Novo serviço</button></div>
    {s && <div className="entrar rounded-2xl bg-painel p-4 mb-4 grid gap-3 sm:grid-cols-2">
      <label className="grid">Nome<input className={campo} value={s.nome} onChange={e => setS({ ...s, nome:e.target.value })}/></label>
      <label className="grid">Categoria<input className={campo} value={s.categoria} onChange={e => setS({ ...s, categoria:e.target.value })}/></label>
      <label className="grid">Preço (R$)<input type="number" min="0" step="0.5" className={campo} value={s.preco/100 || ''} onChange={e => setS({ ...s, preco:Math.round(Number(e.target.value)*100) })}/></label>
      <label className="grid">Duração (minutos)<input type="number" min="5" step="5" className={campo} value={s.duracao || ''} onChange={e => setS({ ...s, duracao:Number(e.target.value) })}/></label>
      <label className="flex gap-2"><input type="checkbox" checked={s.ativo} onChange={e => setS({ ...s, ativo:e.target.checked })}/>Ativo</label>
      <div className="flex justify-end gap-3"><button onClick={() => setS(undefined)}>Fechar</button><button className={botao} disabled={salvando} onClick={() => void gravar()}>Salvar</button></div>
    </div>}
    <ul>{banco.servicos.map(x => <li key={x.id} className="flex flex-wrap justify-between gap-2 py-3 border-b border-marfim/10">
      <span className={x.ativo ? '' : 'opacity-50'}>{x.nome}, {x.duracao} min, {reais(x.preco)}{!x.ativo && ' (inativo)'}</span>
      <span className="flex gap-3"><button className="underline" onClick={() => setS(x)}>Editar</button>
        <button className="underline" onClick={async () => { if (apagar !== x.id) return setApagar(x.id); try { const r = await excluirServicoNoSupabase(x.id); onMudar(r.banco); setApagar(""); avisar(r.usado ? "Serviço desativado por ter histórico." : "Serviço excluído."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao excluir serviço."); } }}>{apagar === x.id ? "Confirmar exclusão" : "Excluir"}</button></span>
    </li>)}</ul>
  </>;
}
