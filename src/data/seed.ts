import type { Banco, Status } from '../types';
import { imagens } from './imagens';

export function criarSeed(): Banco {
  const s = (id:string, nome:string, categoria:string, preco:number, duracao:number) => ({ id, nome, categoria, preco, duracao, ativo:true });
  const servicos = [s('s1','Corte','Cabelo',4500,30), s('s2','Barba','Barba',3500,30), s('s3','Sobrancelha','Acabamento',1500,15),
    s('s4','Pigmentação','Cabelo',5000,45), s('s5','Hidratação','Tratamento',4000,30), s('s6','Corte infantil','Cabelo',4000,30)];
  const p = (id:string, nome:string, foto:string, especialidades:string, comissao:number) => ({ id, nome, foto, especialidades, comissao, ativo:true,
    servicos: servicos.map(x => x.id), jornada:{ dias:[1,2,3,4,5,6], inicio:'09:00', fim:'19:00', pausa:['12:00','13:00'] as [string,string] } });
  const profissionais = [p('p1','Rafael',imagens.rafael,'Degradê e navalhado',45), p('p2','Diego',imagens.diego,'Barba e toalha quente',40), p('p3','Marcos',imagens.marcos,'Tesoura e infantil',40)];
  const clientes = ['João Silva','Pedro Santos','Lucas Oliveira','André Costa','Bruno Lima'].map((nome,i) =>
    ({ id:`c${i+1}`, nome, telefone:`(79) 90000-000${i+1}`, nascimento:`199${i}-12-1${i}`, observacoes:'' }));
  const hoje = new Date();
  const agendamentos = Array.from({ length:18 }, (_, i) => {
    // distribui do dia 1 até alguns dias à frente, sem sobrepor horários
    const dia = i < 6 ? hoje.getDate() : 1 + ((i * 3) % 28);
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), dia, 9 + (i % 3) * 2 + (i >= 9 ? 6 : 0));
    const serv = servicos[i % 6];
    const status: Status = inicio < hoje ? (i % 7 === 0 ? 'nao_compareceu' : 'concluido') : (i % 2 ? 'pendente' : 'confirmado');
    return { id:`a${i}`, protocolo:`NV-${1000+i}`, clienteId:clientes[i%5].id, profissionalId:profissionais[i%3].id,
      servicoIds:[serv.id], inicio:inicio.toISOString(), duracao:serv.duracao, total:serv.preco, status };
  });
  return { servicos, profissionais, clientes, agendamentos };
}
