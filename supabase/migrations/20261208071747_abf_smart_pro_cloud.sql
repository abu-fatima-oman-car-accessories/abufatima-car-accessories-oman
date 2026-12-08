-- ABF SMART PRO cloud foundation
-- Owner-scoped records, RLS, JSON backup, and atomic invoice/stock deduction.
create table if not exists public.abf_owner_backups (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.abf_owner_backups enable row level security;
drop policy if exists abf_backup_select_own on public.abf_owner_backups;
create policy abf_backup_select_own on public.abf_owner_backups for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists abf_backup_insert_own on public.abf_owner_backups;
create policy abf_backup_insert_own on public.abf_owner_backups for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists abf_backup_update_own on public.abf_owner_backups;
create policy abf_backup_update_own on public.abf_owner_backups for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  brand text not null default '',
  category text not null default '',
  sku text not null default '',
  unit_cost numeric(14,3) not null default 0 check (unit_cost >= 0),
  selling_price numeric(14,3) not null default 0 check (selling_price >= 0),
  quantity numeric(14,3) not null default 0 check (quantity >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists abf_products_owner_name_idx on public.abf_products(owner_id, lower(name));
create unique index if not exists abf_products_owner_sku_unique on public.abf_products(owner_id, lower(sku)) where sku <> '';
alter table public.abf_products enable row level security;
drop policy if exists abf_products_owner_all on public.abf_products;
create policy abf_products_owner_all on public.abf_products for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  phone text not null default '',
  vehicle text not null default '',
  language text not null default 'English',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists abf_customers_owner_name_idx on public.abf_customers(owner_id, lower(name));
alter table public.abf_customers enable row level security;
drop policy if exists abf_customers_owner_all on public.abf_customers;
create policy abf_customers_owner_all on public.abf_customers for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invoice_no text not null,
  invoice_date date not null default current_date,
  customer_name text not null,
  phone text not null default '',
  vehicle text not null default '',
  description text not null default '',
  payment_method text not null default 'Cash',
  total numeric(14,3) not null default 0 check (total >= 0),
  currency text not null default 'OMR',
  created_at timestamptz not null default now(),
  unique(owner_id, invoice_no)
);
alter table public.abf_invoices enable row level security;
drop policy if exists abf_invoices_owner_all on public.abf_invoices;
create policy abf_invoices_owner_all on public.abf_invoices for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_invoice_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.abf_invoices(id) on delete cascade,
  product_id uuid references public.abf_products(id) on delete set null,
  product_name text not null,
  sku text not null default '',
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(14,3) not null check (unit_price >= 0),
  line_total numeric(14,3) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
alter table public.abf_invoice_items enable row level security;
drop policy if exists abf_invoice_items_owner_all on public.abf_invoice_items;
create policy abf_invoice_items_owner_all on public.abf_invoice_items for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_stock_movements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.abf_products(id) on delete cascade,
  movement_type text not null check (movement_type in ('opening','purchase','sale','adjustment','return')),
  quantity_delta numeric(14,3) not null,
  reference_type text not null default '',
  reference_id uuid,
  notes text not null default '',
  created_at timestamptz not null default now()
);
alter table public.abf_stock_movements enable row level security;
drop policy if exists abf_stock_movements_owner_all on public.abf_stock_movements;
create policy abf_stock_movements_owner_all on public.abf_stock_movements for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  expense_date date not null default current_date,
  category text not null default 'Other',
  description text not null default '',
  payment_method text not null default 'Cash',
  amount numeric(14,3) not null check (amount >= 0),
  created_at timestamptz not null default now()
);
alter table public.abf_expenses enable row level security;
drop policy if exists abf_expenses_owner_all on public.abf_expenses;
create policy abf_expenses_owner_all on public.abf_expenses for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.abf_appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  booking_date date not null,
  booking_time text not null default '',
  customer_name text not null,
  phone text not null default '',
  vehicle text not null default '',
  service text not null default '',
  status text not null default 'Requested',
  created_at timestamptz not null default now()
);
alter table public.abf_appointments enable row level security;
drop policy if exists abf_appointments_owner_all on public.abf_appointments;
create policy abf_appointments_owner_all on public.abf_appointments for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- All new public-schema tables require explicit Data API grants; RLS scopes rows to the signed-in owner.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.abf_owner_backups, public.abf_products, public.abf_customers, public.abf_invoices, public.abf_invoice_items, public.abf_stock_movements, public.abf_expenses, public.abf_appointments to authenticated;
revoke all on public.abf_owner_backups, public.abf_products, public.abf_customers, public.abf_invoices, public.abf_invoice_items, public.abf_stock_movements, public.abf_expenses, public.abf_appointments from anon;

create or replace function public.abf_create_invoice_with_stock(p_invoice jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_invoice_id uuid;
  v_item jsonb;
  v_qty numeric(14,3);
  v_product_id uuid;
  v_product_name text;
  v_sku text;
  v_unit_price numeric(14,3);
  v_line_total numeric(14,3);
begin
  if v_owner is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'Invoice items must be an array'; end if;
  insert into public.abf_invoices(owner_id, invoice_no, invoice_date, customer_name, phone, vehicle, description, payment_method, total, currency)
  values (
    v_owner,
    coalesce(nullif(p_invoice->>'invoiceNo',''), 'ABF-' || to_char(current_date,'YYYY') || '-' || substr(gen_random_uuid()::text,1,8)),
    coalesce(nullif(p_invoice->>'date','')::date, current_date),
    coalesce(nullif(p_invoice->>'customer',''), 'Walk-in customer'),
    coalesce(p_invoice->>'phone',''),
    coalesce(p_invoice->>'vehicle',''),
    coalesce(p_invoice->>'description',''),
    coalesce(nullif(p_invoice->>'payment',''), 'Cash'),
    coalesce(nullif(p_invoice->>'total','')::numeric, 0),
    'OMR'
  ) returning id into v_invoice_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce(nullif(v_item->>'quantity','')::numeric, 0);
    v_unit_price := coalesce(nullif(v_item->>'unitPrice','')::numeric, 0);
    v_line_total := coalesce(nullif(v_item->>'lineTotal','')::numeric, v_qty * v_unit_price);
    if v_qty <= 0 then raise exception 'Each invoice item must have a positive quantity'; end if;
    v_product_id := nullif(v_item->>'productId','')::uuid;
    v_product_name := coalesce(v_item->>'productName','Service');
    v_sku := coalesce(v_item->>'sku','');
    if v_product_id is not null then
      update public.abf_products
        set quantity = quantity - v_qty, updated_at = now()
        where id = v_product_id and owner_id = v_owner and quantity >= v_qty
        returning name, sku into v_product_name, v_sku;
      if not found then raise exception 'Product not found or insufficient stock for %', v_product_name; end if;
      insert into public.abf_stock_movements(owner_id, product_id, movement_type, quantity_delta, reference_type, reference_id, notes)
      values (v_owner, v_product_id, 'sale', -v_qty, 'invoice', v_invoice_id, 'Automatic stock deduction');
    end if;
    insert into public.abf_invoice_items(owner_id, invoice_id, product_id, product_name, sku, quantity, unit_price, line_total)
    values (v_owner, v_invoice_id, v_product_id, v_product_name, v_sku, v_qty, v_unit_price, v_line_total);
  end loop;
  return v_invoice_id;
end;
$$;
revoke all on function public.abf_create_invoice_with_stock(jsonb,jsonb) from public, anon;
grant execute on function public.abf_create_invoice_with_stock(jsonb,jsonb) to authenticated;
