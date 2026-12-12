-- ABF SMART PRO billing and inventory integrity repair.
-- This migration is intentionally committed only to the repair branch.
-- It is NOT applied to the production Supabase database.
alter table public.abf_invoices
  add column if not exists status text not null default 'posted',
  add column if not exists voided_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'abf_invoices_status_check'
      and conrelid = 'public.abf_invoices'::regclass
  ) then
    alter table public.abf_invoices
      add constraint abf_invoices_status_check check (status in ('posted','voided'));
  end if;
end $$;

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
  v_computed_total numeric(14,3) := 0;
  v_declared_total numeric(14,3);
  v_count integer := 0;
begin
  if v_owner is null then raise exception 'Authentication required'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Invoice items must be an array'; end if;
  v_count := jsonb_array_length(p_items);
  if v_count < 1 or v_count > 100 then raise exception 'Invoice must contain between 1 and 100 items'; end if;
  v_declared_total := coalesce(nullif(p_invoice->>'total','')::numeric, -1);
  if v_declared_total < 0 then raise exception 'Invoice total is required and cannot be negative'; end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce(nullif(v_item->>'quantity','')::numeric, 0);
    v_unit_price := coalesce(nullif(v_item->>'unitPrice','')::numeric, -1);
    v_line_total := coalesce(nullif(v_item->>'lineTotal','')::numeric, -1);
    if v_qty <= 0 then raise exception 'Each invoice item must have a positive quantity'; end if;
    if v_unit_price < 0 then raise exception 'Unit price cannot be negative'; end if;
    if v_line_total < 0 or round(v_line_total,3) <> round(v_qty * v_unit_price,3) then
      raise exception 'Invoice line total does not match quantity multiplied by unit price';
    end if;
    v_computed_total := v_computed_total + round(v_qty * v_unit_price,3);
  end loop;
  v_computed_total := round(v_computed_total,3);
  if round(v_declared_total,3) <> v_computed_total then
    raise exception 'Invoice total does not match the sum of invoice lines';
  end if;

  insert into public.abf_invoices(owner_id, invoice_no, invoice_date, customer_name, phone, vehicle, description, payment_method, total, currency, status)
  values (
    v_owner,
    coalesce(nullif(p_invoice->>'invoiceNo',''), 'ABF-' || to_char(current_date,'YYYY') || '-' || substr(gen_random_uuid()::text,1,8)),
    coalesce(nullif(p_invoice->>'date','')::date, current_date),
    coalesce(nullif(p_invoice->>'customer',''), 'Walk-in customer'),
    coalesce(p_invoice->>'phone',''),
    coalesce(p_invoice->>'vehicle',''),
    coalesce(p_invoice->>'description',''),
    coalesce(nullif(p_invoice->>'payment',''), 'Cash'),
    v_computed_total,
    'OMR',
    'posted'
  ) returning id into v_invoice_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::numeric;
    v_unit_price := (v_item->>'unitPrice')::numeric;
    v_line_total := round(v_qty * v_unit_price,3);
    v_product_id := nullif(v_item->>'productId','')::uuid;
    v_product_name := coalesce(nullif(v_item->>'productName',''), 'Service');
    v_sku := coalesce(v_item->>'sku','');
    if v_product_id is not null then
      update public.abf_products
        set quantity = quantity - v_qty, updated_at = now()
        where id = v_product_id and owner_id = v_owner and quantity >= v_qty
        returning name, sku into v_product_name, v_sku;
      if not found then raise exception 'Product not found or insufficient stock'; end if;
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

create or replace function public.abf_void_invoice_with_stock(p_invoice_no text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_invoice_id uuid;
  v_status text;
  v_item record;
begin
  if v_owner is null then raise exception 'Authentication required'; end if;
  select id, status into v_invoice_id, v_status
  from public.abf_invoices
  where owner_id = v_owner and invoice_no = p_invoice_no
  for update;
  if not found then raise exception 'Invoice not found'; end if;
  if v_status = 'voided' then return v_invoice_id; end if;

  for v_item in
    select product_id, sum(quantity)::numeric(14,3) as quantity
    from public.abf_invoice_items
    where owner_id = v_owner and invoice_id = v_invoice_id and product_id is not null
    group by product_id
  loop
    update public.abf_products
      set quantity = quantity + v_item.quantity, updated_at = now()
      where owner_id = v_owner and id = v_item.product_id;
    if not found then raise exception 'Cannot return stock: invoice product no longer exists'; end if;
    insert into public.abf_stock_movements(owner_id, product_id, movement_type, quantity_delta, reference_type, reference_id, notes)
    values (v_owner, v_item.product_id, 'return', v_item.quantity, 'invoice', v_invoice_id, 'Invoice voided; stock returned');
  end loop;

  update public.abf_invoices
    set status = 'voided', voided_at = now()
    where owner_id = v_owner and id = v_invoice_id;
  return v_invoice_id;
end;
$$;
revoke all on function public.abf_void_invoice_with_stock(text) from public, anon;
grant execute on function public.abf_void_invoice_with_stock(text) to authenticated;
