-- NULL identifies orders created before fulfillment was explicitly selected.
alter table public.orders
  add column fulfillment_method text check (fulfillment_method in ('delivery', 'pickup')),
  add column fulfillment_instructions text;

create or replace function public.create_checkout_order(
  p_customer jsonb,
  p_items jsonb,
  p_fulfillment_method text,
  p_payment_method text
)
returns table(
  order_id uuid,
  order_number bigint,
  subtotal integer,
  shipping_cost integer,
  total integer,
  shipping_method text,
  fulfillment_method text,
  fulfillment_instructions text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  product_row public.products%rowtype;
  settings_row public.store_settings%rowtype;
  new_order_id uuid;
  item_count integer;
  distinct_item_count integer;
  quantity_value integer;
  subtotal_value integer := 0;
  shipping_value integer;
  order_number_value bigint;
  order_shipping_method text;
  pickup_instructions_value text;
begin
  if p_customer is null
    or p_items is null
    or p_fulfillment_method is null
    or p_payment_method is null
    or jsonb_typeof(p_customer) <> 'object'
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) < 1
    or jsonb_array_length(p_items) > 30 then
    raise exception 'Invalid checkout data';
  end if;
  if p_fulfillment_method not in ('delivery', 'pickup') then
    raise exception 'Invalid fulfillment method';
  end if;
  if p_payment_method not in ('mercadopago', 'bank_transfer') then
    raise exception 'Invalid payment method';
  end if;
  if char_length(trim(coalesce(p_customer->>'name', ''))) not between 3 and 120
    or char_length(trim(coalesce(p_customer->>'email', ''))) not between 3 and 254
    or char_length(trim(coalesce(p_customer->>'phone', ''))) not between 8 and 30
    or char_length(coalesce(p_customer->>'notes', '')) > 500 then
    raise exception 'Invalid customer data';
  end if;
  if p_fulfillment_method = 'delivery' and (
    char_length(trim(coalesce(p_customer->>'region', ''))) not between 2 and 80
    or char_length(trim(coalesce(p_customer->>'commune', ''))) not between 2 and 80
    or char_length(trim(coalesce(p_customer->>'address', ''))) not between 5 and 200
  ) then
    raise exception 'Delivery address is required';
  end if;

  select * into settings_row from public.store_settings where id = true for share;
  if not found or settings_row.shipping_mode not in ('flat_rate', 'coordinate', 'shipit') then
    raise exception 'Shipping is not configured';
  end if;
  if p_fulfillment_method = 'pickup' then
    if settings_row.pickup_enabled is distinct from true then raise exception 'Pickup is disabled'; end if;
    pickup_instructions_value := settings_row.pickup_instructions;
    order_shipping_method := 'pickup';
  elsif settings_row.shipping_mode = 'flat_rate' then
    order_shipping_method := 'flat_rate';
  else
    order_shipping_method := 'coordinate';
  end if;
  if p_payment_method = 'mercadopago'
    and p_fulfillment_method = 'delivery'
    and settings_row.shipping_mode <> 'flat_rate' then
    raise exception 'Delivery must be quoted before Mercado Pago';
  end if;
  if p_payment_method = 'bank_transfer' and not exists (
    select 1 from public.bank_transfer_settings where id = true and enabled = true for share
  ) then
    raise exception 'Bank transfer is disabled';
  end if;

  select count(*), count(distinct value->>'productId')
    into item_count, distinct_item_count from jsonb_array_elements(p_items);
  if item_count <> distinct_item_count then raise exception 'Duplicate product'; end if;

  for item in select value from jsonb_array_elements(p_items) order by value->>'productId' loop
    if coalesce(item->>'quantity', '') !~ '^\d+$' then raise exception 'Invalid quantity'; end if;
    quantity_value := (item->>'quantity')::integer;
    if quantity_value < 1 or quantity_value > 20 then raise exception 'Invalid quantity'; end if;
    select * into product_row from public.products where slug = item->>'productId' for update;
    if not found or not product_row.active or product_row.stock < quantity_value then
      raise exception 'Product unavailable: %', item->>'productId';
    end if;
    subtotal_value := subtotal_value + product_row.price * quantity_value;
  end loop;

  shipping_value := case
    when p_fulfillment_method = 'pickup' then 0
    when settings_row.shipping_mode <> 'flat_rate' then 0
    when settings_row.free_shipping_threshold is not null and subtotal_value >= settings_row.free_shipping_threshold then 0
    else settings_row.flat_shipping_rate
  end;

  insert into public.orders (
    customer_name, customer_email, customer_phone, shipping_address, shipping_commune,
    shipping_region, customer_notes, shipping_method, shipping_cost, subtotal, total,
    fulfillment_method, fulfillment_instructions, payment_method, payment_status, status, fulfillment_status
  ) values (
    trim(p_customer->>'name'), trim(p_customer->>'email'), trim(p_customer->>'phone'),
    case when p_fulfillment_method = 'delivery' then trim(p_customer->>'address') else '' end,
    case when p_fulfillment_method = 'delivery' then trim(p_customer->>'commune') else '' end,
    case when p_fulfillment_method = 'delivery' then trim(p_customer->>'region') else '' end,
    coalesce(p_customer->>'notes', ''), order_shipping_method, shipping_value,
    subtotal_value, subtotal_value + shipping_value, p_fulfillment_method,
    pickup_instructions_value, p_payment_method, 'pending', 'pending_payment', 'unfulfilled'
  ) returning id, public.orders.order_number into new_order_id, order_number_value;

  for item in select value from jsonb_array_elements(p_items) order by value->>'productId' loop
    quantity_value := (item->>'quantity')::integer;
    select * into product_row from public.products where slug = item->>'productId';
    insert into public.order_items (order_id, product_id, product_slug, product_name, unit_price, quantity)
    values (new_order_id, product_row.id, product_row.slug, product_row.name, product_row.price, quantity_value);
  end loop;

  return query select new_order_id, order_number_value, subtotal_value, shipping_value,
    subtotal_value + shipping_value, order_shipping_method, p_fulfillment_method, pickup_instructions_value;
end;
$$;

revoke all on function public.create_checkout_order(jsonb, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.create_checkout_order(jsonb, jsonb, text, text) to service_role;

-- Keep the deployed service-only RPC callable during app rollout and rollback; new code uses the validated RPC above.
