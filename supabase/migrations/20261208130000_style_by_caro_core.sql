-- Style By Caro: core schema for Supabase.
-- Existing IDs remain TEXT-compatible with the previous D1 model.
create extension if not exists pgcrypto;

create table if not exists public.products (
 id text primary key, name text not null, sku text not null unique, barcode text unique,
 category text not null default 'Autres', description text not null default '',
 purchase_price bigint not null default 0 check (purchase_price >= 0),
 sale_price bigint not null default 0 check (sale_price >= 0),
 promo_price bigint check (promo_price is null or promo_price >= 0),
 stock numeric(12,2) not null default 0 check (stock >= 0),
 stock_alert numeric(12,2) not null default 0 check (stock_alert >= 0),
 size text not null default '', color text not null default '', image_url text not null default '',
 supplier text not null default '', active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.customers (
 id text primary key, name text not null, phone text not null unique, email text not null default '',
 notes text not null default '', loyalty_points integer not null default 0 check (loyalty_points >= 0),
 lifetime_spend bigint not null default 0 check (lifetime_spend >= 0),
 loyalty_tier text not null default 'Fidèle' check (loyalty_tier in ('Fidèle','Bronze','Argent','VIP')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.invoices (
 id text primary key, invoice_number text not null unique, customer_name text not null default '',
 customer_phone text not null default '', subtotal bigint not null default 0, discount bigint not null default 0,
 total bigint not null default 0, payment_method text not null default 'Espèces',
 status text not null default 'paid' check (status in ('paid','unpaid','cancelled')),
 loyalty_points_earned integer not null default 0, loyalty_points_redeemed integer not null default 0,
 created_at timestamptz not null default now()
);
create table if not exists public.invoice_items (
 id text primary key, invoice_id text not null references public.invoices(id) on delete cascade,
 product_id text references public.products(id) on delete set null, product_name text not null,
 quantity numeric(12,2) not null check (quantity > 0), unit_price bigint not null default 0,
 line_total bigint not null default 0, unit_cost bigint not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.expenses (
 id text primary key, label text not null, category text not null default 'Autres',
 amount bigint not null check (amount >= 0), payment_method text not null default '',
 notes text not null default '', created_at timestamptz not null default now()
);
create table if not exists public.stock_movements (
 id text primary key, product_id text not null references public.products(id) on delete restrict,
 movement_type text not null check (movement_type in ('in','out','adjust')),
 quantity numeric(12,2) not null, note text not null default '', created_at timestamptz not null default now()
);
create table if not exists public.loyalty_transactions (
 id text primary key, customer_id text not null references public.customers(id) on delete restrict,
 invoice_id text references public.invoices(id) on delete set null, points_delta integer not null,
 reason text not null, created_at timestamptz not null default now()
);
create table if not exists public.orders (
 id text primary key, order_number text not null unique, customer_name text not null, customer_phone text not null,
 customer_email text not null default '', delivery_address text not null default '', delivery_zone text not null default '',
 notes text not null default '', status text not null default 'pending'
 check (status in ('pending','confirmed','preparing','ready','delivered','cancelled')),
 payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid')),
 subtotal bigint not null default 0, delivery_fee bigint not null default 0, total bigint not null default 0,
 stock_reserved boolean not null default false, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.order_items (
 id text primary key, order_id text not null references public.orders(id) on delete cascade,
 product_id text references public.products(id) on delete set null, product_name text not null,
 sku text not null default '', quantity integer not null check (quantity > 0),
 unit_price bigint not null default 0, line_total bigint not null default 0
);
create table if not exists public.live_sessions (
 id text primary key, title text not null, status text not null default 'ready'
 check (status in ('ready','live','ended','planned')), provider text not null default 'webrtc_p2p',
 created_at timestamptz not null default now(), started_at timestamptz, ended_at timestamptz
);
create table if not exists public.live_participants (
 id text primary key, session_id text not null references public.live_sessions(id) on delete cascade,
 role text not null check (role in ('host','viewer')), joined_at timestamptz not null default now(),
 last_seen timestamptz not null default now()
);
create table if not exists public.live_signals (
 id bigint generated always as identity primary key,
 session_id text not null references public.live_sessions(id) on delete cascade,
 from_id text not null, to_id text not null, payload jsonb not null, created_at timestamptz not null default now()
);
create table if not exists public.admin_auth_attempts (
 id bigint generated always as identity primary key, ip_hash text not null, attempted_at bigint not null,
 successful boolean not null default false
);
create table if not exists public.admin_users (
 email text primary key, password_hash text not null, password_salt text not null, created_at timestamptz not null default now()
);
create table if not exists public.admin_sessions (
 token_hash text primary key, email text not null references public.admin_users(email) on delete cascade,
 expires_at bigint not null, created_at bigint not null
);
create table if not exists public.public_order_attempts (
 id bigint generated always as identity primary key, ip_hash text not null, attempted_at bigint not null
);

create index if not exists idx_products_active_name on public.products(active,name);
create index if not exists idx_invoices_created on public.invoices(created_at desc);
create index if not exists idx_invoice_items_invoice on public.invoice_items(invoice_id);
create index if not exists idx_invoice_items_product on public.invoice_items(product_id);
create index if not exists idx_expenses_created on public.expenses(created_at desc);
create index if not exists idx_stock_movements_product_date on public.stock_movements(product_id,created_at desc);
create index if not exists idx_loyalty_customer_date on public.loyalty_transactions(customer_id,created_at desc);
create index if not exists idx_loyalty_transactions_invoice on public.loyalty_transactions(invoice_id);
create index if not exists idx_orders_created on public.orders(created_at desc);
create index if not exists idx_orders_status on public.orders(status,created_at desc);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_order_items_product on public.order_items(product_id);
create index if not exists idx_live_participants_session on public.live_participants(session_id,last_seen);
create index if not exists idx_live_signals_recipient on public.live_signals(session_id,to_id,id);
create index if not exists idx_admin_attempts_ip_time on public.admin_auth_attempts(ip_hash,attempted_at desc);
create index if not exists idx_admin_sessions_email on public.admin_sessions(email);
create index if not exists idx_public_order_attempts_ip_time on public.public_order_attempts(ip_hash,attempted_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at before update on public.customers for each row execute function public.set_updated_at();
drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders for each row execute function public.set_updated_at();

alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.expenses enable row level security;
alter table public.stock_movements enable row level security;
alter table public.loyalty_transactions enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.live_sessions enable row level security;
alter table public.live_participants enable row level security;
alter table public.live_signals enable row level security;
alter table public.admin_auth_attempts enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.public_order_attempts enable row level security;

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
create policy products_insert on public.products for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists products_update on public.products;
create policy products_update on public.products for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin') with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists products_delete on public.products;
create policy products_delete on public.products for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists internal_tables_deny_clients on public.admin_auth_attempts;
create policy internal_tables_deny_clients on public.admin_auth_attempts for all to anon, authenticated using (false) with check (false);
drop policy if exists internal_tables_deny_clients on public.admin_sessions;
create policy internal_tables_deny_clients on public.admin_sessions for all to anon, authenticated using (false) with check (false);
drop policy if exists internal_tables_deny_clients on public.admin_users;
create policy internal_tables_deny_clients on public.admin_users for all to anon, authenticated using (false) with check (false);
drop policy if exists internal_tables_deny_clients on public.public_order_attempts;
create policy internal_tables_deny_clients on public.public_order_attempts for all to anon, authenticated using (false) with check (false);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('style-by-caro-products','style-by-caro-products',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "public can view product photos" on storage.objects;
create policy "public can view product photos" on storage.objects for select to anon, authenticated using (bucket_id='style-by-caro-products');
drop policy if exists "admins upload product photos" on storage.objects;
create policy "admins upload product photos" on storage.objects for insert to authenticated with check (bucket_id='style-by-caro-products' and (select auth.jwt()) -> 'app_metadata' ->> 'role'='admin');
drop policy if exists "admins update product photos" on storage.objects;
create policy "admins update product photos" on storage.objects for update to authenticated using (bucket_id='style-by-caro-products' and (select auth.jwt()) -> 'app_metadata' ->> 'role'='admin') with check (bucket_id='style-by-caro-products' and (select auth.jwt()) -> 'app_metadata' ->> 'role'='admin');
drop policy if exists "admins delete product photos" on storage.objects;
create policy "admins delete product photos" on storage.objects for delete to authenticated using (bucket_id='style-by-caro-products' and (select auth.jwt()) -> 'app_metadata' ->> 'role'='admin');
