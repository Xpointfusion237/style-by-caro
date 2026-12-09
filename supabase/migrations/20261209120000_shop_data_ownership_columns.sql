-- Multi-shop ownership foundation for the existing commerce schema.
-- shop_id remains nullable during the transition; API routes must derive it from
-- the authenticated account and enforce it before account provisioning is enabled.
alter table public.products add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.customers add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.invoices add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.invoice_items add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.expenses add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.stock_movements add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.loyalty_transactions add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.orders add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.order_items add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.live_sessions add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.live_participants add column if not exists shop_id uuid references public.shops(id) on delete restrict;
alter table public.live_signals add column if not exists shop_id uuid references public.shops(id) on delete restrict;
create index if not exists idx_products_shop_active_name on public.products(shop_id,active,name);
create index if not exists idx_customers_shop_name on public.customers(shop_id,name);
create index if not exists idx_invoices_shop_created on public.invoices(shop_id,created_at desc);
create index if not exists idx_invoice_items_shop_invoice on public.invoice_items(shop_id,invoice_id);
create index if not exists idx_expenses_shop_created on public.expenses(shop_id,created_at desc);
create index if not exists idx_stock_movements_shop_date on public.stock_movements(shop_id,created_at desc);
create index if not exists idx_loyalty_shop_customer_date on public.loyalty_transactions(shop_id,customer_id,created_at desc);
create index if not exists idx_orders_shop_created on public.orders(shop_id,created_at desc);
create index if not exists idx_order_items_shop_order on public.order_items(shop_id,order_id);
create index if not exists idx_live_sessions_shop_created on public.live_sessions(shop_id,created_at desc);
create index if not exists idx_live_participants_shop_session on public.live_participants(shop_id,session_id);
create index if not exists idx_live_signals_shop_session on public.live_signals(shop_id,session_id,to_id,id);
