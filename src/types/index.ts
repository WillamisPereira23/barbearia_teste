export type Perfil = 'cliente' | 'barbeiro' | 'admin';
export type Status = 'pendente'|'confirmado'|'em_atendimento'|'concluido'|'cancelado'|'nao_compareceu';
export interface Servico { id:string; nome:string; categoria:string; preco:number; duracao:number; ativo:boolean }
export interface PacotePopular { id:string; nome:string; preco:number; itens:string[]; popular:boolean; ativo:boolean; ordem:number }
export interface Profissional { id:string; nome:string; foto:string; especialidades:string; comissao:number; ativo:boolean; servicos:string[];
  bio?:string; telefone?:string; email?:string; semana?:(Turno|null)[]; bloqueios?:{ id:string; inicio:string; fim:string; motivo:string }[];
  ajustes?:Record<string,{ preco?:number; duracao?:number }>;
  jornada:{dias:number[]; inicio:string; fim:string; pausa:[string,string]} }
export interface Turno { inicio:string; fim:string; pausaIni:string; pausaFim:string }
export interface Cliente { id:string; nome:string; telefone:string; nascimento:string; observacoes:string }
export interface Agendamento { id:string; protocolo:string; clienteId:string; profissionalId:string; servicoIds:string[];
  inicio:string; duracao:number; total:number; status:Status; servicosSnapshot?:{ id:string|null; nome:string }[]; comissaoPct?:number; pagamento?:string; comissaoBase?:number; resgate?:{ tipo:Regra['tipo']; custo:number; desconto:number } }
export interface Regra { tipo:'cortes'|'pontos'; meta:number; valor:number }
export interface Config { nome:string; logo:string; endereco:string; cidade:string; whatsapp:string; abre:string; fecha:string; dias:number[]; agendarMin:number; cancelarMin:number }
export interface Banco { config?:Config; comissaoNoGratis?:boolean; fidelidade?:Regra; servicos:Servico[]; pacotes:PacotePopular[]; profissionais:Profissional[]; clientes:Cliente[]; agendamentos:Agendamento[] }
export interface Sessao { perfil:Perfil; nome:string; id:string; authId?:string }
