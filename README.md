# Barbearia Navalha

Aplicação React + TypeScript + Vite com autenticação Google e Supabase.

## Desenvolvimento local

1. Instale as dependências com `npm install`.
2. Copie `.env.example` para `.env.local` e use a URL e a chave pública `publishable` do projeto Supabase.
3. Inicie com `npm run dev` e abra a URL indicada pelo Vite. Se a porta 5173 estiver ocupada, o Vite pode usar 5174; permita essa origem em **Supabase → Authentication → URL Configuration**.

Não coloque chave `secret` ou `service_role` no navegador. `.env.local` é local e não deve ser compartilhado.

## Login e perfis

O provedor Google está configurado no Supabase. Novos usuários recebem o perfil `cliente`; os perfis `barbeiro` e `admin` são atribuídos manualmente no banco. A conta administradora inicial já está configurada.

## Estado do banco

As migrações M1, M2, M3 e M4 estão aplicadas no projeto Supabase de produção. M3 fornece o fluxo RPC de agendamento para clientes autenticados. M4 conecta as leituras administrativas e grava serviços, clientes, configurações, fidelidade, profissionais e encaixes administrativos ao banco.

O Dashboard usa dados reais. Ainda é necessário cadastrar a equipe e jornadas reais para liberar horários. Algumas telas de cliente e barbeiro continuam usando LocalStorage; a retomada desse trabalho está documentada em [RETOMAR.md](RETOMAR.md).
