import { createContext, useContext, useState, type ReactNode } from 'react';
const Ctx = createContext<(msg:string)=>void>(() => {});
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }:{ children:ReactNode }) {
  const [msg, setMsg] = useState<{texto:string; n:number}|null>(null);
  const avisar = (texto:string) => { const n = Date.now(); setMsg({ texto, n }); setTimeout(() => setMsg(m => m?.n === n ? null : m), 3000); };
  return <Ctx.Provider value={avisar}>{children}
    {msg && <div key={msg.n} role="status" className="entrar fixed bottom-4 inset-x-4 sm:left-auto rounded-xl bg-marfim text-fundo px-5 py-3 font-semibold">{msg.texto}</div>}
  </Ctx.Provider>;
}
export const Vazio = ({ texto }:{ texto:string }) => <p className="rounded-xl border border-dashed border-marfim/20 p-6 text-marfim/60">{texto}</p>;
