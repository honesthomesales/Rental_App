-- RESET: core tables only
-- NOTE: This is add-only; we are not dropping legacy objects here.

-- Tenants
create table if not exists public."RENT_tenants" (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Properties
create table if not exists public."RENT_properties" (
  id uuid primary key default gen_random_uuid(),
  address_line1 text not null,
  address_line2 text,
  city text not null,
  state text not null,
  postal_code text not null,
  unit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Leases
create table if not exists public."RENT_leases" (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  property_id uuid not null,
  lease_start_date date not null,
  lease_end_date date,
  rent numeric(12,2) not null,
  status text not null default 'active', -- active | ended | pending
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint "RENT_leases_tenant_id_fkey"
    foreign key (tenant_id) references public."RENT_tenants"(id) on delete restrict,
  constraint "RENT_leases_property_id_fkey"
    foreign key (property_id) references public."RENT_properties"(id) on delete restrict
);
create index if not exists idx_leases_tenant on public."RENT_leases"(tenant_id);
create index if not exists idx_leases_property on public."RENT_leases"(property_id);
create index if not exists idx_leases_status on public."RENT_leases"(status);

-- Payments
create table if not exists public."RENT_payments" (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid not null,
  payment_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  method text,       -- zelle | cash_app | cash | check | other (free text for now)
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint "RENT_payments_lease_id_fkey"
    foreign key (lease_id) references public."RENT_leases"(id) on delete cascade
);
create index if not exists idx_payments_lease on public."RENT_payments"(lease_id);
create index if not exists idx_payments_date on public."RENT_payments"(payment_date);

-- Triggers to keep updated_at fresh
create or replace function public._touch_updated_at()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end; $$ language plpgsql;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'tg_touch_tenants') then
    create trigger tg_touch_tenants before update on public."RENT_tenants"
      for each row execute function public._touch_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'tg_touch_properties') then
    create trigger tg_touch_properties before update on public."RENT_properties"
      for each row execute function public._touch_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'tg_touch_leases') then
    create trigger tg_touch_leases before update on public."RENT_leases"
      for each row execute function public._touch_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'tg_touch_payments') then
    create trigger tg_touch_payments before update on public."RENT_payments"
      for each row execute function public._touch_updated_at();
  end if;
end$$;

-- Row Level Security (on; policies added next migration)
alter table public."RENT_tenants" enable row level security;
alter table public."RENT_properties" enable row level security;
alter table public."RENT_leases" enable row level security;
alter table public."RENT_payments" enable row level security;
