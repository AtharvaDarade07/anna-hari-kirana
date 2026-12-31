-- Anna Hari Kirana — Udhaari Khata
-- Canonical Supabase / PostgreSQL Schema
-- Run this script once in the Supabase Dashboard -> SQL Editor.

-- 1. Customers Table
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  note text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Transactions Table
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  type text not null check (type in ('credit', 'payment')),
  amount numeric(10, 2) not null check (amount > 0),
  payment_mode text check (payment_mode in ('cash', 'upi', 'other')),
  note text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 3. Indexes
create index if not exists idx_customers_owner_id
  on public.customers (owner_id);

-- Non-unique index so family members / shared numbers are allowed
create index if not exists idx_customers_owner_phone
  on public.customers (owner_id, phone);

create index if not exists idx_transactions_owner_id
  on public.transactions (owner_id);

create index if not exists idx_transactions_customer_occurred_at
  on public.transactions (customer_id, occurred_at desc);

-- 4. Live Customer Balances View (security_invoker respects caller RLS)
create or replace view public.customer_balances
with (security_invoker = true) as
select
  c.id,
  c.owner_id,
  c.name,
  c.phone,
  c.note,
  c.is_archived,
  c.created_at,
  coalesce(
    sum(
      case
        when t.type = 'credit' then t.amount
        when t.type = 'payment' then -t.amount
        else 0
      end
    ),
    0
  )::numeric(10, 2) as current_balance,
  max(t.occurred_at) as last_transaction_at
from public.customers c
left join public.transactions t
  on t.customer_id = c.id
 and t.owner_id = c.owner_id
group by
  c.id,
  c.owner_id,
  c.name,
  c.phone,
  c.note,
  c.is_archived,
  c.created_at;

-- 5. Enable Row Level Security (RLS)
alter table public.customers enable row level security;
alter table public.transactions enable row level security;

-- 6. Explicit Privileges (Least Privilege)
revoke all on table public.customers from anon, authenticated;
revoke all on table public.transactions from anon, authenticated;
revoke all on table public.customer_balances from anon, authenticated;

grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.transactions to authenticated;
grant select on table public.customer_balances to authenticated;

-- 7. RLS Policies — public.customers (cached auth.uid() per statement)
drop policy if exists "customers_select_own" on public.customers;
create policy "customers_select_own"
  on public.customers
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "customers_insert_own" on public.customers;
create policy "customers_insert_own"
  on public.customers
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own"
  on public.customers
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "customers_delete_own" on public.customers;
create policy "customers_delete_own"
  on public.customers
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- 8. RLS Policies — public.transactions
-- Write policies additionally verify the referenced customer belongs to the same owner.
drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own"
  on public.transactions
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.customers c
      where c.id = customer_id
        and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own"
  on public.transactions
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.customers c
      where c.id = customer_id
        and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own"
  on public.transactions
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);
