import { getConfig } from './config';
import type { Agendamento, Banco, Profissional } from '../types';

export const diaISO = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

export const turno = (p:Profissional, dia:number) => p.semana ? p.semana[dia] : p.jornada.dias.includes(dia)
  ? { inicio:p.jornada.inicio, fim:p.jornada.fim, pausaIni:p.jornada.pausa[0], pausaFim:p.jornada.pausa[1] } : null;

export const podeAlterar = (a:Agendamento, banco:Banco) => ['pendente','confirmado'].includes(a.status) &&
  new Date(a.inicio).getTime() - Date.now() >= getConfig(banco).cancelarMin*60000;
