import { useState } from 'react';
import { extrato, regraDe } from '../services/fidelidade';
import { salvarFidelidadeNoSupabase, salvarComissaoGratuitaNoSupabase } from '../services/admin-data';
import { useToast } from '../components/ui';
import { reais } from './Inicio';
import { campo, botao } from './Servicos';
import type { Banco, Regra } from '../types';

export function Cartao({ banco, clienteId }:{ banco:Banco; clienteId:string }) {
  const { regra, movs, saldo } = extrato(banco, clienteId);
  const selos = regra.tipo === 'cortes';
  return <div className="entrar rounded-2xl bg-painel border border-ambar/40 p-5 mb-5">
    <h2 className="font-titulo text-xl">Cartão fidelidade</h2>
    <p className="text-marfim/60">{saldo} de {regra.meta} {selos ? 'selos' : 'pontos'} para {selos ? '1 corte grátis' : `${reais(regra.valor)} de desconto`}</p>
    {selos && regra.meta <= 20 ? <div className="flex flex-wrap gap-2 mt-3">{Array.from({ length:regra.meta }, (_,i) => <span key={i} style={{ animationDelay:`${i*60}ms` }} className={`entrar size-9 rounded-full grid place-items-center border-2 border-ambar ${i < saldo ? 'bg-ambar text-fundo' : ''}`}>{i < saldo ? '✂' : ''}</span>)}</div>
      : <div className="h-3 bg-fundo rounded-full mt-3"><div className="h-full bg-ambar rounded-full transition-all" style={{ width:`${Math.min(100, saldo/regra.meta*100)}%` }}/></div>}
    {saldo >= regra.meta && <p className="text-ambar mt-3">Recompensa disponível. Marque a opção ao confirmar o próximo agendamento.</p>}
    <details className="mt-3"><summary>Histórico</summary>{!movs.length && <p>Nenhum lançamento ainda.</p>}
      {movs.map((m,i) => <p key={i}>{new Date(m.data).toLocaleDateString('pt-BR')}: {m.qtd > 0 ? `+${m.qtd} ganho` : `${m.qtd} resgate`}</p>)}</details>
  </div>;
}

export function RegraFidelidade({ banco, onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [r, setR] = useState<Regra>(regraDe(banco));
  const [salvando, setSalvando] = useState(false);
  const gravar = async () => {
    if (!(r.meta >= 1) || (r.tipo === 'pontos' && !(r.valor > 0))) return avisar('Informe uma meta e um desconto maiores que zero.');
    setSalvando(true); try { onMudar(await salvarFidelidadeNoSupabase(r)); avisar("Regra salva no Supabase."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao salvar regra."); } finally { setSalvando(false); }
  };
  return <div className="grid gap-3 max-w-md">
    <h1 className="font-titulo font-extrabold text-3xl">Fidelidade</h1>
    <label className="grid">Modelo<select className={campo} value={r.tipo} onChange={e => setR({ ...r, tipo:e.target.value as Regra['tipo'], meta:e.target.value === 'cortes' ? 10 : 300 })}><option value="cortes">Selo por corte</option><option value="pontos">1 ponto por real gasto</option></select></label>
    <label className="grid">Meta ({r.tipo})<input type="number" min="1" className={campo} value={r.meta || ''} onChange={e => setR({ ...r, meta:Math.floor(Number(e.target.value)) })}/></label>
    {r.tipo === 'pontos' && <label className="grid">Desconto da recompensa (R$)<input type="number" min="1" className={campo} value={r.valor/100 || ''} onChange={e => setR({ ...r, valor:Math.round(Number(e.target.value)*100) })}/></label>}
    <button className={botao} disabled={salvando} onClick={() => void gravar()}>Salvar regra</button>
    <button role="switch" aria-checked={!!banco.comissaoNoGratis} className="flex items-center justify-between gap-3 rounded-xl bg-painel p-4 mt-4 text-left"
      onClick={async () => { const v = !banco.comissaoNoGratis; try { onMudar(await salvarComissaoGratuitaNoSupabase(v)); avisar(v ? "Comissão ativada." : "Comissão desativada."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao atualizar comissão."); } }}>
      <span>Pagar comissão no corte grátis<small className="block text-marfim/60">Vale para os atendimentos concluídos a partir de agora.</small></span>
      <span className={`shrink-0 w-12 h-7 rounded-full p-1 transition-colors ${banco.comissaoNoGratis ? 'bg-ambar' : 'bg-fundo'}`}><span className={`block size-5 rounded-full bg-marfim transition-transform ${banco.comissaoNoGratis ? 'translate-x-5' : ''}`}/></span>
    </button>
    <h2 className="font-titulo text-xl mt-4">Saldos</h2>
    {banco.clientes.map(c => <p key={c.id} className="flex justify-between border-b border-marfim/10 py-2"><span>{c.nome}</span><span className="text-ambar">{extrato(banco, c.id).saldo}</span></p>)}
  </div>;
}
