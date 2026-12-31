# Retomar o projeto Barbearia

Leia este arquivo primeiro ao continuar o trabalho. A pessoa usuária pediu confirmação antes de cada nova etapa com impacto no banco ou publicação.

## Estado atual

- A aplicação está em `C:\DavClub\Full_Stack\TESTE-REVISAO\barbearia`.
- O projeto Supabase é `gmdssjnvykdrbygowahq` (Barbearia, produção).
- Login Google está funcionando. A conta `willamis.dev@gmail.com` tem papel `admin`.
- `.env.local` contém a URL e a chave pública `publishable` atual. Nunca imprimir, copiar para documentação nem compartilhar o valor dessa chave.
- O servidor local usou `http://localhost:5174/` porque a porta 5173 estava ocupada. Ao rodar `npm run dev`, usar a URL que o Vite mostrar.
- O Dashboard administrativo agora lê dados reais do Supabase. Serviços, clientes, configurações e fidelidade usam gravações diretas com RLS; equipe e encaixes usam RPCs administrativas.

## Migrações no Supabase

As migrações M1–M4 abaixo estão aplicadas em produção:

1. `20261229000100_initial_schema.sql` — tabelas e catálogo inicial.
2. `20261229000200_auth_roles_rls.sql` — perfis, trigger de cliente e políticas RLS.
3. `20261230000100_server_booking_rpc.sql` — consulta de profissionais/horários e criação de reserva pelo visitante autenticado com Google.
4. `20261230000200_admin_management_rpcs.sql` — `admin_save_professional` e `admin_upsert_appointment`.

As cinco migrações listadas estão aplicadas em produção. A M5 (`20261230000300_customer_barber_agenda_rpcs.sql`) foi confirmada no histórico remoto; `supabase db push --dry-run` informou que não há migrações pendentes.

## Dados reais conhecidos

Uma consulta remota anterior encontrou 6 serviços ativos e nenhum profissional/agendamento. Esse retrato ficou desatualizado: a pessoa usuária já cadastrou um profissional real e confirmou que agendamentos de cliente e admin foram salvos. Não inventar profissionais ou horários; cadastrar somente informações reais fornecidas pela pessoa usuária.

## Verificações feitas

- `npm run build` passou após as mudanças de M4.
- A migração M4 foi aplicada e confirmada no histórico remoto.
- O login admin foi corrigido atualizando a variável local para a chave pública correta do projeto. A chave em si não deve ser registrada neste arquivo.
- `npm run build` passou após a migração dos painéis e dos fluxos de agendamento. O Vite avisou que o bundle JavaScript passa de 500 kB.

## Estado mais recente

- O profissional real foi cadastrado na aba **Equipe** e continuou aparecendo após recarregar.
- A pessoa usuária confirmou que agendamentos de cliente e de admin foram salvos com sucesso.
- A pessoa usuária conferiu o painel autenticado de cliente; a captura mostrou o agendamento real e o cartão fidelidade carregados.
- A pessoa usuária confirmou que o reagendamento do cliente foi feito e que o novo horário persistiu após recarregar a agenda.
- A pessoa usuária confirmou que o agendamento também aparece na agenda da conta de barbeiro.
- O barbeiro alterou o status do agendamento para **Confirmado**; a chamada RPC e a atualização da tela foram confirmadas pela pessoa usuária.
- O cliente cancelou o agendamento e confirmou que o status **Cancelado** persistiu após recarregar.
- A pessoa usuária confirmou que o atendimento concluído ocorreu de fato e pediu para manter o status **Concluído**.
- Consulta somente leitura confirmou comissão de 40% sobre base de R$ 35,00 (R$ 14,00) no agendamento concluído.
- As telas `Painel` e `Barbeiro` agora carregam os dados pelo Supabase e chamam RPCs para cancelamento/reagendamento do cliente e atualização de status pelo barbeiro.
- A M5 (`20261230000300_customer_barber_agenda_rpcs.sql`) consta no histórico remoto de produção. A verificação `db push --dry-run` confirmou o banco atualizado.
- O servidor Vite foi iniciado em `http://127.0.0.1:5173/`; se não estiver mais rodando, iniciar `npm run dev` e usar a URL exibida.

## Próximo passo recomendado

1. Investigar qualquer fluxo residual que ainda use `src/repositories/db.ts`, especialmente o carregamento inicial em `src/app/App.tsx` e funções legadas em `src/services/agenda.ts`, `src/services/admin.ts`, `src/services/config.ts` e `src/services/fidelidade.ts`.
2. Pedir confirmação antes de qualquer nova alteração que grave no Supabase de produção ou publique a aplicação.

## Como retomar

Na próxima conversa, anexar ou abrir este projeto e dizer: **“Leia o RETOMAR.md e continue do próximo passo. Peça minha confirmação a cada etapa.”**
