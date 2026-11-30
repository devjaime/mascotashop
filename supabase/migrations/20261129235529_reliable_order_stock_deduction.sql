create table public.order_payment_reviews (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider = 'mercadopago'),
  provider_payment_id text not null,
  order_id uuid references public.orders(id) on delete set null,
  provider_status text not null,
  reason text not null,
  details text not null default '',
  created_at timestamptz not null default now(),
  unique (provider_payment_id, reason)
);
create index order_payment_reviews_created_at_idx on public.order_payment_reviews(created_at desc);
alter table public.order_payment_reviews enable row level security;
revoke all on public.order_payment_reviews from public, anon, authenticated;
grant select on public.order_payment_reviews to authenticated, service_role;
create policy "Admins can read payment reviews" on public.order_payment_reviews for select to authenticated
using (exists (select 1 from public.admin_users where user_id = (select auth.uid())));

create or replace function public.deduct_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare item_row record; current_stock integer; line_count integer; invalid_count integer;
begin
  select count(*), count(*) filter (where product_id is null or quantity < 1)
    into line_count, invalid_count from public.order_items where order_id = p_order_id;
  if line_count = 0 or invalid_count > 0 then raise exception 'Order has missing or invalid items' using errcode = 'PST01'; end if;

  for item_row in
    select oi.product_id, sum(oi.quantity)::integer as quantity
    from public.order_items oi where oi.order_id = p_order_id
    group by oi.product_id order by oi.product_id
  loop
    select p.stock into current_stock from public.products p where p.id = item_row.product_id for update;
    if not found or current_stock < item_row.quantity then raise exception 'Insufficient or missing stock' using errcode = 'PST01'; end if;
  end loop;

  update public.products p set stock = p.stock - items.quantity
  from (
    select oi.product_id, sum(oi.quantity)::integer as quantity
    from public.order_items oi where oi.order_id = p_order_id group by oi.product_id
  ) items where p.id = items.product_id;
end;
$$;
revoke all on function public.deduct_order_stock(uuid) from public, anon, authenticated, service_role;

create or replace function public.confirm_bank_transfer_payment(p_order_id uuid, p_shipping_cost integer default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare order_row public.orders%rowtype; agreed_shipping integer;
begin
  select * into order_row from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if order_row.payment_method <> 'bank_transfer' then raise exception 'Order is not a bank transfer'; end if;
  if order_row.payment_status = 'approved' then return false; end if;
  if order_row.payment_status <> 'pending' or order_row.status <> 'pending_payment' then
    raise exception 'Order is not awaiting transfer payment';
  end if;
  if order_row.shipping_method = 'coordinate' then
    if p_shipping_cost is null or p_shipping_cost < 0 then raise exception 'An explicit agreed shipping fee is required'; end if;
    agreed_shipping := p_shipping_cost;
  else
    if p_shipping_cost is not null then raise exception 'Do not override fixed shipping'; end if;
    agreed_shipping := order_row.shipping_cost;
  end if;
  perform public.deduct_order_stock(p_order_id);
  update public.orders set payment_status = 'approved', status = 'paid', fulfillment_status = 'unfulfilled',
    shipping_cost = agreed_shipping, total = order_row.subtotal + agreed_shipping where id = p_order_id;
  return true;
end;
$$;
revoke all on function public.confirm_bank_transfer_payment(uuid, integer) from public, anon, authenticated;
grant execute on function public.confirm_bank_transfer_payment(uuid, integer) to service_role;

create or replace function public.process_mercadopago_payment(p_order_id uuid, p_payment_id text, p_provider_status text)
returns text language plpgsql security definer set search_path = '' as $$
declare order_row public.orders%rowtype; review_reason text;
begin
  if nullif(trim(p_payment_id), '') is null or p_provider_status is null or p_provider_status not in ('approved','pending','in_process','rejected','cancelled','refunded','charged_back') then
    raise exception 'Invalid provider payment event';
  end if;
  select * into order_row from public.orders where id = p_order_id for update;
  if not found then
    insert into public.order_payment_reviews(provider, provider_payment_id, order_id, provider_status, reason, details)
    values ('mercadopago', p_payment_id, null, p_provider_status, 'order_missing', 'No existe el pedido indicado')
    on conflict do nothing;
    return 'review_required';
  end if;
  if order_row.payment_method <> 'mercadopago' then
    insert into public.order_payment_reviews(provider, provider_payment_id, order_id, provider_status, reason, details)
    values ('mercadopago', p_payment_id, p_order_id, p_provider_status, 'payment_method_mismatch', 'El pedido no corresponde a Mercado Pago')
    on conflict do nothing;
    return 'review_required';
  end if;

  if order_row.payment_status = 'approved' then
    if p_provider_status in ('refunded','charged_back') and order_row.mp_payment_id = p_payment_id then
      review_reason := 'external_refund_after_approval';
    elsif p_provider_status = 'approved' and order_row.mp_payment_id is distinct from p_payment_id then
      review_reason := 'different_approved_payment';
    else
      return 'duplicate';
    end if;
  elsif order_row.payment_status in ('cancelled','rejected','refunded') or order_row.status = 'cancelled' or order_row.fulfillment_status = 'cancelled' then
    if p_provider_status = 'approved' then review_reason := 'late_approval_after_cancellation';
    else return 'terminal'; end if;
  elsif p_provider_status = 'approved' then
    if exists (select 1 from public.order_payment_reviews r where r.provider_payment_id = p_payment_id) then
      return 'review_required';
    end if;
    begin
      if order_row.payment_status <> 'pending' or order_row.status <> 'pending_payment' then
        review_reason := 'order_not_awaiting_payment';
      else
        perform public.deduct_order_stock(p_order_id);
        update public.orders set payment_status = 'approved', status = 'paid', mp_payment_id = p_payment_id
        where id = p_order_id;
        return 'approved';
      end if;
    exception when sqlstate 'PST01' then
      review_reason := 'stock_or_order_validation_failed';
    end;
  elsif p_provider_status in ('rejected','cancelled') then
    if order_row.payment_status = 'pending' and order_row.status = 'pending_payment' then
      update public.orders set payment_status = p_provider_status,
        status = case when p_provider_status = 'rejected' then 'payment_failed' else 'cancelled' end,
        fulfillment_status = case when p_provider_status = 'cancelled' then 'cancelled' else fulfillment_status end,
        mp_payment_id = p_payment_id where id = p_order_id;
    end if;
    return 'updated';
  else
    return 'ignored';
  end if;

  insert into public.order_payment_reviews(provider, provider_payment_id, order_id, provider_status, reason, details)
  values ('mercadopago', p_payment_id, p_order_id, p_provider_status, review_reason,
    case review_reason
      when 'late_approval_after_cancellation' then 'Pago aprobado después de cancelar el pedido; revisar manualmente.'
      when 'different_approved_payment' then 'Otro pago distinto ya aprobó este pedido; revisar manualmente.'
      when 'external_refund_after_approval' then 'Mercado Pago informó un reembolso o contracargo; revisar manualmente. No se repuso stock.'
      else 'No fue posible asignar stock o validar todas las líneas; revisar manualmente.' end)
  on conflict (provider_payment_id, reason) do nothing;
  return 'review_required';
end;
$$;
revoke all on function public.process_mercadopago_payment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.process_mercadopago_payment(uuid, text, text) to service_role;

create or replace function public.confirm_order_payment(p_order_id uuid, p_payment_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare outcome text;
begin
  outcome := public.process_mercadopago_payment(p_order_id, p_payment_id, 'approved');
  return outcome = 'approved';
end;
$$;
revoke all on function public.confirm_order_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_order_payment(uuid, text) to service_role;
