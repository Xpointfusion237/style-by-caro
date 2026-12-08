-- Realtime publication and optimized RLS policies for Style By Caro.
do $$
declare t text;
begin
 foreach t in array array['customers','invoices','invoice_items','expenses','stock_movements','loyalty_transactions','orders','order_items','live_sessions','live_participants','live_signals'] loop
  execute format('drop policy if exists admin_full_access on public.%I',t);
  execute format('create policy admin_full_access on public.%I for all to authenticated using (((select auth.jwt()) -> ''app_metadata'' ->> ''role'') = ''admin'') with check (((select auth.jwt()) -> ''app_metadata'' ->> ''role'') = ''admin'')',t);
 end loop;
end $$;

drop policy if exists products_read on public.products;
create policy products_read on public.products for select to anon, authenticated
using (active = true or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));
drop policy if exists products_insert on public.products;
create policy products_insert on public.products for insert to authenticated
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists products_update on public.products;
create policy products_update on public.products for update to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists products_delete on public.products;
create policy products_delete on public.products for delete to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

do $$
declare t regclass;
begin
 foreach t in array array[
  'public.products'::regclass,'public.orders'::regclass,'public.live_sessions'::regclass,
  'public.live_participants'::regclass,'public.live_signals'::regclass
 ] loop
  if not exists (
   select 1 from pg_publication_tables
   where pubname='supabase_realtime' and schemaname='public' and tablename=split_part(t::text,'.',2)
  ) then
   execute format('alter publication supabase_realtime add table %s',t);
  end if;
 end loop;
end $$;
