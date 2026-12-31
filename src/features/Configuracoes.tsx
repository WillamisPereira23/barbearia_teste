import { useState } from 'react';
import { getConfig } from '../services/config';
import { salvarConfiguracaoNoSupabase } from '../services/admin-data';
import { useToast } from '../components/ui';
import { campo, botao } from './Servicos';
import type { Banco, Config } from '../types';

export function Configuracoes({ banco, onMudar }:{ banco:Banco; onMudar:(b:Banco)=>void }) {
  const avisar = useToast();
  const [c, setC] = useState<Config>(getConfig(banco));
  const [salvando, setSalvando] = useState(false);
  const texto = (r:string, k:'nome'|'logo'|'endereco'|'cidade'|'whatsapp'|'abre'|'fecha', tipo='text') =>
    <label className="grid">{r}<input type={tipo} className={campo} value={c[k]} onChange={e => setC({ ...c, [k]:e.target.value })}/></label>;
  const numero = (r:string, k:'agendarMin'|'cancelarMin') => <label className="grid">{r}<input type="number" min="0" className={campo} value={c[k]} onChange={e => setC({ ...c, [k]:Math.max(0, Number(e.target.value)) })}/></label>;
  const gravar = async () => {
    if (!c.nome.trim() || c.whatsapp.replace(/\D/g,'').length < 12 || c.abre >= c.fecha) return avisar('Revise o nome, o WhatsApp (com 55 e DDD) e os horários.');
    setSalvando(true); try { onMudar(await salvarConfiguracaoNoSupabase({ ...c, whatsapp:c.whatsapp.replace(/\D/g, "") })); avisar("Configurações salvas no Supabase."); } catch (e) { avisar(e instanceof Error ? e.message : "Falha ao salvar configurações."); } finally { setSalvando(false); }
  };
  return <div className="entrar grid gap-3 max-w-lg">
    <h1 className="font-titulo font-extrabold text-3xl">Configurações</h1>
    {texto('Nome da barbearia','nome')}{texto('Link do logo','logo')}{texto('Endereço','endereco')}{texto('Cidade e UF','cidade')}{texto('WhatsApp','whatsapp','tel')}{texto('Abre às','abre','time')}{texto('Fecha às','fecha','time')}
    <fieldset><legend>Dias abertos</legend>{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((n,i) => <label key={n} className="inline-flex gap-1 mr-3"><input type="checkbox" checked={c.dias.includes(i)} onChange={e => setC({ ...c, dias:e.target.checked ? [...c.dias, i] : c.dias.filter(d => d !== i) })}/>{n}</label>)}</fieldset>
    {numero('Antecedência para agendar (minutos)','agendarMin')}{numero('Antecedência para cancelar (minutos)','cancelarMin')}
    <button disabled={salvando} className={botao} onClick={() => void gravar()}>{salvando ? "Salvando..." : "Salvar configurações"}</button>
  </div>;
}
