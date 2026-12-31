-- M1: estrutura inicial do banco da barbearia.
-- A API permanece fechada enquanto as políticas RLS forem definidas na M2.

create extension if not exists btree_gist with schema extensions;

create table public.shop_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'Navalha',
  logo_url text,
  address text,
  city text,
  whatsapp text,
  opens_at time not null default '09:00',
  closes_at time not null default '19:00',
  open_days smallint[] not null default array[1, 2, 3, 4, 5, 6]::smallint[],
  booking_notice_minutes integer not null default 60 check (booking_notice_minutes >= 0),
  cancellation_notice_minutes integer not null default 120 check (cancellation_notice_minutes >= 0),
  commission_on_free boolean not null default false,
  loyalty_type text not null default 'cortes' check (loyalty_type in ('cortes', 'pontos')),
  loyalty_goal integer not null default 10 check (loyalty_goal > 0),
  loyalty_value_cents integer not null default 2000 check (loyalty_value_cents >= 0),
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (opens_at < closes_at),
  check (open_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[])
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  category text not null default '',
  price_cents integer not null check (price_cents > 0),
  duration_minutes integer not null check (duration_minutes > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  photo_url text,
  specialties text not null default '',
  bio text,
  phone text,
  email text,
  commission_percent numeric(5, 2) not null default 40 check (commission_percent between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.professional_services (
  professional_id uuid not null references public.professionals(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  price_override_cents integer check (price_override_cents > 0),
  duration_override_minutes integer check (duration_override_minutes > 0),
  primary key (professional_id, service_id)
);

create table public.professional_weekly_schedule (
  professional_id uuid not null references public.professionals(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  break_starts_at time,
  break_ends_at time,
  primary key (professional_id, weekday),
  check (starts_at < ends_at),
  check ((break_starts_at is null and break_ends_at is null) or
         (break_starts_at is not null and break_ends_at is not null and
          starts_at <= break_starts_at and break_starts_at < break_ends_at and break_ends_at <= ends_at))
);

create table public.professional_blocks (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  check (starts_at < ends_at)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text not null,
  birth_date date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (phone)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  professional_id uuid not null references public.professionals(id) on delete restrict,
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes > 0),
  ends_at timestamptz not null,
  total_cents integer not null check (total_cents >= 0),
  status text not null default 'pendente'
    check (status in ('pendente', 'confirmado', 'em_atendimento', 'concluido', 'cancelado', 'nao_compareceu')),
  commission_percent numeric(5, 2) check (commission_percent between 0 and 100),
  commission_base_cents integer check (commission_base_cents >= 0),
  payment_method text,
  reward_redemption jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- Materializa o fim para que a constraint GiST use uma expressão imutável.
create function public.set_appointment_ends_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.ends_at := new.starts_at + make_interval(mins => new.duration_minutes);
  return new;
end;
$$;

create trigger appointments_set_ends_at
before insert or update on public.appointments
for each row execute function public.set_appointment_ends_at();

-- Snapshot dos itens preserva nome, preço e duração mesmo se um serviço for removido.
create table public.appointment_services (
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,
  price_cents integer not null check (price_cents >= 0),
  duration_minutes integer not null check (duration_minutes > 0),
  primary key (appointment_id, service_name)
);

-- Intervalos semiabertos permitem um atendimento começar quando o anterior termina.
-- Cancelamentos liberam o horário; todos os demais status mantêm a reserva.
alter table public.appointments
  add constraint appointments_no_professional_overlap
  exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelado');

create index appointments_customer_starts_at_idx on public.appointments (customer_id, starts_at desc);
create index appointments_professional_starts_at_idx on public.appointments (professional_id, starts_at);
create index professional_blocks_professional_starts_at_idx on public.professional_blocks (professional_id, starts_at);

-- Os registros de equipe e clientes de demonstração do protótipo não são dados reais.
-- Criamos apenas serviços e configurações públicas que já têm valores definidos no projeto.
insert into public.shop_settings (id) values (1);

insert into public.services (id, name, category, price_cents, duration_minutes) values
  ('00000000-0000-4000-8000-000000000001', 'Corte', 'Cabelo', 4500, 30),
  ('00000000-0000-4000-8000-000000000002', 'Barba', 'Barba', 3500, 30),
  ('00000000-0000-4000-8000-000000000003', 'Sobrancelha', 'Acabamento', 1500, 15),
  ('00000000-0000-4000-8000-000000000004', 'Pigmentação', 'Cabelo', 5000, 45),
  ('00000000-0000-4000-8000-000000000005', 'Hidratação', 'Tratamento', 4000, 30),
  ('00000000-0000-4000-8000-000000000006', 'Corte infantil', 'Cabelo', 4000, 30);

-- RLS é ativada já na criação. As políticas de acesso por perfil entram na M2.
alter table public.shop_settings enable row level security;
alter table public.services enable row level security;
alter table public.professionals enable row level security;
alter table public.professional_services enable row level security;
alter table public.professional_weekly_schedule enable row level security;
alter table public.professional_blocks enable row level security;
alter table public.customers enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_services enable row level security;
