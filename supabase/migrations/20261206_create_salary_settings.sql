-- Configuração do salário (valor e regra de quando cai), uma linha por usuário.
create table if not exists public.salary_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  config jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.salary_settings enable row level security;

drop policy if exists "salary_settings: dono" on public.salary_settings;
create policy "salary_settings: dono" on public.salary_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
