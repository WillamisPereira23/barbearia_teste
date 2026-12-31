import { criarSeed } from '../data/seed';
import type { Banco } from '../types';
const CHAVE = 'barbearia:v1';
export function salvar(banco: Banco) { try { localStorage.setItem(CHAVE, JSON.stringify(banco)); } catch { /* sem armazenamento */ } }
export function carregar(): Banco {
  try { const v = localStorage.getItem(CHAVE); if (v) return JSON.parse(v); } catch { /* usa o seed */ }
  const novo = criarSeed(); salvar(novo); return novo;
}
