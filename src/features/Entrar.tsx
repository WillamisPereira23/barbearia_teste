import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { supabase, supabaseConfigError } from '../lib/supabase';
import { botao } from './Servicos';

export function Entrar({ onEntrar, erro, carregando }:{ onEntrar:()=>Promise<void>; erro:string|null; carregando:boolean }) {
  const [enviando, setEnviando] = useState(false);
  const [erroLocal, setErroLocal] = useState<string|null>(null);
  const configurar = supabaseConfigError;
  const entrar = async () => {
    setEnviando(true); setErroLocal(null);
    try { await onEntrar(); }
    catch (e) { setErroLocal(e instanceof Error ? e.message : 'Não foi possível iniciar o login.'); }
    finally { setEnviando(false); }
  };

  return <section className="entrar grid gap-3 max-w-sm">
    <h1 className="font-titulo font-extrabold text-3xl">Acesse seus horários</h1>
    {configurar && <p role="status" className="text-marfim/70">{configurar}</p>}
    {(erroLocal || erro) && <p role="alert" className="text-ambar">{erroLocal || erro}</p>}
    <button className={`${botao} inline-flex items-center justify-center gap-2 disabled:opacity-50`}
      disabled={!supabase || carregando || enviando} onClick={() => void entrar()}>
      <LogIn size={18}/>{enviando ? 'Abrindo Google…' : carregando ? 'Verificando conta…' : 'Continuar com Google'}
    </button>
  </section>;
}
