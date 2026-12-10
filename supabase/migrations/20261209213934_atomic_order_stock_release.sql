-- Restore reserved product stock when a confirmed order is cancelled.
create or replace function public.release_order_stock(p_order_id text)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_order public.orders%rowtype;
  v_item record;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Commande introuvable.');
  end if;

  if not v_order.stock_reserved then
    return jsonb_build_object('success', true, 'already_released', true);
  end if;

  for v_item in
    select product_id, sum(quantity)::numeric as quantity
    from public.order_items
    where order_id = p_order_id and product_id is not null
    group by product_id
    order by product_id
  loop
    perform 1
    from public.products
    where id = v_item.product_id
    for update;
  end loop;

  for v_item in
    select product_id, sum(quantity)::numeric as quantity
    from public.order_items
    where order_id = p_order_id and product_id is not null
    group by product_id
    order by product_id
  loop
    update public.products
    set stock = stock + v_item.quantity, updated_at = now()
    where id = v_item.product_id;

    insert into public.stock_movements
      (id, product_id, movement_type, quantity, note)
    values
      (gen_random_uuid()::text, v_item.product_id, 'in', v_item.quantity,
       'Libération commande ' || v_order.order_number);
  end loop;

  update public.orders
  set stock_reserved = false, updated_at = now()
  where id = p_order_id;

  return jsonb_build_object('success', true, 'released', true);
end;
$function$;

revoke all on function public.release_order_stock(text) from public, anon, authenticated;
grant execute on function public.release_order_stock(text) to service_role;
