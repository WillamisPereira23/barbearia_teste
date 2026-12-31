import { carregar, salvar } from '../repositories/db';
import { barbearia } from '../data/barbearia';
import type { Banco, Config } from '../types';
const padrao:Config = { nome:barbearia.nome, logo:'', endereco:barbearia.endereco, cidade:barbearia.cidade, whatsapp:'5579900000000',
  abre:'09:00', fecha:'19:00', dias:[1,2,3,4,5,6], agendarMin:60, cancelarMin:120 };
export const getConfig = (b:Banco):Config => ({ ...padrao, ...b.config });
export function salvarConfig(c:Config) { const b = carregar(); b.config = c; salvar(b); return b; }
