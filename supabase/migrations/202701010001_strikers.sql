-- Dedicated to Poké Strikers. Only the Vercel function can access these rows.
begin;
create table if not exists public.ps_credentials (
  username text primary key, salt text not null, digest text not null
);
create table if not exists public.ps_ladder (
  id integer primary key check (id = 1), rev bigint not null default 0,
  payload jsonb not null default '{}'::jsonb
);
alter table public.ps_credentials enable row level security;
alter table public.ps_ladder enable row level security;
revoke all on public.ps_credentials, public.ps_ladder from public, anon, authenticated;
grant select, insert on public.ps_credentials to service_role;
grant select, update on public.ps_ladder to service_role;
insert into public.ps_ladder (id) values (1) on conflict do nothing;
commit;
