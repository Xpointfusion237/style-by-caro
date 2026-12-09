-- One-time D1 migration already applied to style-by-caro-auth.
-- Do not execute this file a second time: SQLite ALTER TABLE ADD COLUMN is not repeatable.
CREATE TABLE IF NOT EXISTS shops (
 id TEXT PRIMARY KEY NOT NULL,
 name TEXT NOT NULL,
 owner_email TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('active','suspended','pending')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE products ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE customers ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE invoices ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE invoice_items ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE expenses ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE stock_movements ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE loyalty_transactions ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE orders ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE order_items ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE live_sessions ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE admin_users ADD COLUMN role TEXT NOT NULL DEFAULT 'developer' CHECK(role IN ('developer','admin','employee'));
ALTER TABLE admin_users ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE admin_users ADD COLUMN permissions TEXT NOT NULL DEFAULT '{}';
ALTER TABLE admin_users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1));
ALTER TABLE admin_users ADD COLUMN created_by TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_one_developer ON admin_users(role) WHERE role='developer';
CREATE INDEX IF NOT EXISTS idx_products_shop_active_name ON products(shop_id,active,name);
CREATE INDEX IF NOT EXISTS idx_customers_shop_name ON customers(shop_id,name);
CREATE INDEX IF NOT EXISTS idx_invoices_shop_created ON invoices(shop_id,created_at);
CREATE INDEX IF NOT EXISTS idx_invoice_items_shop_invoice ON invoice_items(shop_id,invoice_id);
CREATE INDEX IF NOT EXISTS idx_expenses_shop_created ON expenses(shop_id,created_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_shop_date ON stock_movements(shop_id,created_at);
CREATE INDEX IF NOT EXISTS idx_loyalty_shop_customer_date ON loyalty_transactions(shop_id,customer_id,created_at);
CREATE INDEX IF NOT EXISTS idx_orders_shop_created ON orders(shop_id,created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_shop_order ON order_items(shop_id,order_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_shop_created ON live_sessions(shop_id,created_at);
