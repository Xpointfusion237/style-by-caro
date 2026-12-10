-- Atomically reserve product stock when a pending order is confirmed.
create or replace function public.reserve_order_stock(p_order_id text)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_stock numeric;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Commande introuvable.');
  end if;

  if v_order.stock_reserved then
    return jsonb_build_object('success', true, 'already_reserved', true);
  end if;

  if v_order.status <> 'pending' then
    return jsonb_build_object('success', false, 'error', 'La commande ne peut plus être confirmée.');
  end if;

  for v_item in
    select product_id, sum(quantity)::numeric as quantity, min(product_name) as product_name
    from public.order_items
    where order_id = p_order_id and product_id is not null
    group by product_id
    order by product_id
  loop
    select stock into v_stock
    from public.products
    where id = v_item.product_id and active = true
    for update;

    if not found or v_stock < v_item.quantity then
      return jsonb_build_object(
        'success', false,
        'error', 'Stock insuffisant pour ' || coalesce(v_item.product_name, 'un article') || '.'
      );
    end if;
  end loop;

  for v_item in
    select product_id, sum(quantity)::numeric as quantity, min(product_name) as product_name
    from public.order_items
    where order_id = p_order_id and product_id is not null
    group by product_id
    order by product_id
  loop
    update public.products
    set stock = stock - v_item.quantity, updated_at = now()
    where id = v_item.product_id;

    insert into public.stock_movements
      (id, product_id, movement_type, quantity, note)
    values
      (gen_random_uuid()::text, v_item.product_id, 'out', v_item.quantity,
       'Réservation commande ' || v_order.order_number);
  end loop;

  update public.orders
  set stock_reserved = true, updated_at = now()
  where id = p_order_id;

  return jsonb_build_object('success', true, 'reserved', true);
end;
$function$;

revoke all on function public.reserve_order_stock(text) from public, anon, authenticated;
grant execute on function public.reserve_order_stock(text) to service_role;
