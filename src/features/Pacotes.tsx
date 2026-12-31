import { useState } from 'react';
import { excluirPacoteNoSupabase, salvarPacoteNoSupabase } from '../services/admin-data';
import { useToast } from '../components/ui';
import { reais } from './Inicio';
import { campo, botao } from './Servicos';
import type { Banco, PacotePopular } from '../types';

export function Pacotes({ banco, onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [pacote, setPacote] = useState<PacotePopular>();
  const [apagar, setApagar] = useState('');
  const [salvando, setSalvando] = useState(false);
  const novo = () => setPacote({
    id:crypto.randomUUID(), nome:'', preco:0, itens:[], popular:false, ativo:true,
    ordem:banco.pacotes.reduce((maior,p) => Math.max(maior,p.ordem), -1) + 1,
  });
  const gravar = async () => {
    if (!pacote?.nome.trim() || pacote.preco <= 0 || !pacote.itens.some(item => item.trim())) {
      avisar('Informe o nome, um preço maior que zero e ao menos um item.');
      return;
    }
    setSalvando(true);
    try {
      onMudar(await salvarPacoteNoSupabase({ ...pacote, nome:pacote.nome.trim(), itens:pacote.itens.map(item => item.trim()).filter(Boolean) }));
      setPacote(undefined);
      avisar('Pacote salvo.');
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível salvar o pacote.');
    } finally { setSalvando(false); }
  };

  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="font-titulo text-3xl font-extrabold">Pacotes populares</h1><p className="text-marfim/60">Edite os pacotes que aparecem na página inicial.</p></div>
      <button className={botao} onClick={novo}>Novo pacote</button>
    </div>
    {pacote && <div className="entrar mb-5 grid gap-3 rounded-2xl bg-painel p-4 sm:grid-cols-2">
      <label className="grid">Nome do pacote<input className={campo} maxLength={100} value={pacote.nome} onChange={e => setPacote({ ...pacote, nome:e.target.value })}/></label>
      <label className="grid">Preço (R$)<input type="number" min="0.01" step="0.01" className={campo} value={pacote.preco/100 || ''} onChange={e => setPacote({ ...pacote, preco:Math.round(Number(e.target.value)*100) })}/></label>
      <label className="grid sm:col-span-2">Itens do pacote (um por linha)<textarea rows={5} className={campo} value={pacote.itens.join('\n')} onChange={e => setPacote({ ...pacote, itens:e.target.value.split(/\r?\n/) })}/></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={pacote.popular} onChange={e => setPacote({ ...pacote, popular:e.target.checked })}/>Destacar como mais popular</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={pacote.ativo} onChange={e => setPacote({ ...pacote, ativo:e.target.checked })}/>Mostrar na página inicial</label>
      <label className="grid">Ordem de exibição<input type="number" min="0" className={campo} value={pacote.ordem} onChange={e => setPacote({ ...pacote, ordem:Math.max(0, Math.floor(Number(e.target.value))) })}/></label>
      <div className="flex items-end justify-end gap-3"><button onClick={() => setPacote(undefined)}>Cancelar</button><button className={botao} disabled={salvando} onClick={() => void gravar()}>{salvando ? 'Salvando…' : 'Salvar pacote'}</button></div>
    </div>}
    {!banco.pacotes.length && <p className="rounded-xl border border-marfim/10 bg-painel p-5 text-marfim/60">Nenhum pacote cadastrado. Crie um pacote para ele aparecer na página inicial.</p>}
    <ul>{banco.pacotes.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-marfim/10 py-3">
      <span className={p.ativo ? '' : 'opacity-50'}><strong>{p.nome}</strong> — {reais(p.preco)}{p.popular && ' · Mais popular'}{!p.ativo && ' · Oculto'}<small className="mt-1 block text-marfim/60">{p.itens.join(' · ')}</small></span>
      <span className="flex gap-3"><button className="underline" onClick={() => setPacote({ ...p })}>Editar</button><button className="underline" onClick={async () => {
        if (apagar !== p.id) { setApagar(p.id); return; }
        try { onMudar(await excluirPacoteNoSupabase(p.id)); setApagar(''); avisar('Pacote excluído.'); }
        catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível excluir o pacote.'); }
      }}>{apagar === p.id ? 'Confirmar exclusão' : 'Excluir'}</button></span>
    </li>)}</ul>
  </>;
}
