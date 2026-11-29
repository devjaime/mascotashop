create table public.bank_transfer_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  bank_name text not null default '' check (char_length(bank_name) <= 100),
  account_type text not null default '' check (account_type in ('', 'corriente', 'vista', 'ahorro')),
  account_number text not null default '' check (char_length(account_number) <= 40),
  rut text not null default '' check (char_length(rut) <= 20),
  email text not null default '' check (char_length(email) <= 254),
  account_holder text not null default '' check (char_length(account_holder) <= 120),
  shipping_instructions text not null default 'Coordina el envío o retiro según se indique en estas instrucciones. Espera la confirmación del total antes de transferir.' check (char_length(shipping_instructions) between 10 and 500),
  updated_at timestamptz not null default now(),
  constraint bank_transfer_required_fields check (
    not enabled or (
      char_length(bank_name) between 2 and 100
      and account_type in ('corriente', 'vista', 'ahorro')
      and char_length(account_number) between 4 and 40
      and rut ~ '^\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]$'
      and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    )
  )
);

insert into public.bank_transfer_settings (id) values (true);
alter table public.bank_transfer_settings enable row level security;
revoke all on public.bank_transfer_settings from public, anon, authenticated;
grant select, insert, update on public.bank_transfer_settings to service_role;

create trigger bank_transfer_settings_set_updated_at before update on public.bank_transfer_settings
for each row execute function public.set_updated_at();

alter table public.orders add column payment_method text not null default 'mercadopago'
  check (payment_method in ('mercadopago', 'bank_transfer'));

create or replace function public.create_bank_transfer_order(p_customer jsonb, p_items jsonb)
returns table(order_id uuid, order_number bigint, subtotal integer, shipping_cost integer, total integer, shipping_method text)
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  product_row public.products%rowtype;
  settings_row public.store_settings%rowtype;
  new_order_id uuid;
  item_count integer;
  bank_transfer_enabled boolean;
  seen_count integer := 0;
  subtotal_value integer := 0;
  shipping_value integer;
  order_number_value bigint;
  quantity_value integer;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Invalid items';
  end if;
  select count(*), count(distinct value->>'productId') into item_count, seen_count
    from jsonb_array_elements(p_items);
  if item_count <> seen_count then raise exception 'Duplicate product'; end if;

  select * into settings_row from public.store_settings where id = true;
  if not found or settings_row.shipping_mode not in ('flat_rate', 'coordinate') then
    raise exception 'Transfer checkout requires fixed or coordinated shipping';
  end if;
  select enabled into bank_transfer_enabled from public.bank_transfer_settings where id = true for share;
  if bank_transfer_enabled is distinct from true then raise exception 'Bank transfer is disabled'; end if;

  for item in select value from jsonb_array_elements(p_items) order by value->>'productId' loop
    if (item->>'quantity') !~ '^\d+$' then raise exception 'Invalid quantity'; end if;
    quantity_value := (item->>'quantity')::integer;
    if quantity_value < 1 or quantity_value > 20 then raise exception 'Invalid quantity'; end if;
    select * into product_row from public.products
      where slug = item->>'productId' for update;
    if not found or not product_row.active or product_row.stock < quantity_value then
      raise exception 'Product unavailable: %', item->>'productId';
    end if;
    subtotal_value := subtotal_value + product_row.price * quantity_value;
  end loop;

  shipping_value := case
    when settings_row.shipping_mode = 'coordinate' then 0
    when settings_row.free_shipping_threshold is not null and subtotal_value >= settings_row.free_shipping_threshold then 0
    else settings_row.flat_shipping_rate
  end;
  insert into public.orders (
    customer_name, customer_email, customer_phone, shipping_address, shipping_commune,
    shipping_region, customer_notes, shipping_method, shipping_cost, subtotal, total,
    payment_method, payment_status, status, fulfillment_status
  ) values (
    p_customer->>'name', p_customer->>'email', p_customer->>'phone', p_customer->>'address',
    p_customer->>'commune', p_customer->>'region', coalesce(p_customer->>'notes', ''),
    settings_row.shipping_mode, shipping_value, subtotal_value, subtotal_value + shipping_value,
    'bank_transfer', 'pending', 'pending_payment', 'unfulfilled'
  ) returning id, public.orders.order_number into new_order_id, order_number_value;

  for item in select value from jsonb_array_elements(p_items) order by value->>'productId' loop
    quantity_value := (item->>'quantity')::integer;
    select * into product_row from public.products where slug = item->>'productId';
    insert into public.order_items (order_id, product_id, product_slug, product_name, unit_price, quantity)
    values (new_order_id, product_row.id, product_row.slug, product_row.name, product_row.price, quantity_value);
  end loop;

  return query select new_order_id, order_number_value, subtotal_value, shipping_value, subtotal_value + shipping_value, settings_row.shipping_mode;
end;
$$;
revoke all on function public.create_bank_transfer_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_bank_transfer_order(jsonb, jsonb) to service_role;

create or replace function public.confirm_bank_transfer_payment(p_order_id uuid, p_shipping_cost integer default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  order_row public.orders%rowtype;
  item_row record;
  current_stock integer;
  agreed_shipping integer;
begin
  select * into order_row from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if order_row.payment_method <> 'bank_transfer' then raise exception 'Order is not a bank transfer'; end if;
  if order_row.payment_status = 'approved' then return false; end if;
  if order_row.payment_status <> 'pending' or order_row.status <> 'pending_payment' then
    raise exception 'Order is not awaiting transfer payment';
  end if;
  if order_row.shipping_method = 'coordinate' then
    if p_shipping_cost is null or p_shipping_cost < 0 then
      raise exception 'An explicit agreed shipping fee is required for coordinated orders';
    end if;
    agreed_shipping := p_shipping_cost;
  else
    if p_shipping_cost is not null then raise exception 'Do not override fixed shipping'; end if;
    agreed_shipping := order_row.shipping_cost;
  end if;

  for item_row in
    select oi.product_id, oi.quantity from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id is not null order by oi.product_id for update of oi
  loop
    select stock into current_stock from public.products where id = item_row.product_id for update;
    if not found or current_stock < item_row.quantity then raise exception 'Insufficient stock'; end if;
  end loop;

  update public.products p set stock = p.stock - oi.quantity
    from public.order_items oi where oi.order_id = p_order_id and oi.product_id = p.id;
  update public.orders set payment_status = 'approved', status = 'paid', fulfillment_status = 'unfulfilled',
    shipping_cost = agreed_shipping, total = order_row.subtotal + agreed_shipping
    where id = p_order_id;
  return true;
end;
$$;
revoke all on function public.confirm_bank_transfer_payment(uuid, integer) from public, anon, authenticated;
grant execute on function public.confirm_bank_transfer_payment(uuid, integer) to service_role;

create or replace function public.confirm_order_payment(p_order_id uuid, p_payment_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare current_status text; current_method text;
  item_row record;
  current_stock integer;
begin
  select payment_status, payment_method into current_status, current_method
    from public.orders where id = p_order_id for update;
  if current_status is null then raise exception 'Order not found'; end if;
  if current_method <> 'mercadopago' then raise exception 'Order is not a Mercado Pago order'; end if;
  if current_status = 'approved' then return false; end if;
  for item_row in
    select oi.product_id, sum(oi.quantity)::integer as quantity
    from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id is not null
    group by oi.product_id
    order by oi.product_id
  loop
    select p.stock into current_stock
    from public.products p
    where p.id = item_row.product_id
    for update;
    if not found or current_stock < item_row.quantity then raise exception 'Insufficient stock'; end if;
  end loop;
  update public.products p set stock = p.stock - items.quantity
    from (
      select oi.product_id, sum(oi.quantity)::integer as quantity
      from public.order_items oi
      where oi.order_id = p_order_id and oi.product_id is not null
      group by oi.product_id
    ) items
    where items.product_id = p.id;
  update public.orders set payment_status = 'approved', status = 'paid', mp_payment_id = p_payment_id
  where id = p_order_id;
  return true;
end;
$$;
revoke all on function public.confirm_order_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_order_payment(uuid, text) to service_role;
