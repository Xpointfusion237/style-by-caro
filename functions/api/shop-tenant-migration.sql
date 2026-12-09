-- D1 tenant schema extension (applied to style-by-caro-auth).
CREATE TABLE IF NOT EXISTS shops (
 id TEXT PRIMARY KEY NOT NULL,
 name TEXT NOT NULL,
 owner_email TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('active','suspended','pending')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Applied once to the existing empty D1 commerce tables:
-- ALTER TABLE products ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE customers ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE invoices ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE invoice_items ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE expenses ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE stock_movements ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE loyalty_transactions ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE orders ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE order_items ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE live_sessions ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE admin_users ADD COLUMN role TEXT NOT NULL DEFAULT 'developer' CHECK(role IN ('developer','admin','employee'));
-- ALTER TABLE admin_users ADD COLUMN shop_id TEXT REFERENCES shops(id) ON DELETE RESTRICT;
-- ALTER TABLE admin_users ADD COLUMN permissions TEXT NOT NULL DEFAULT '{}';
-- ALTER TABLE admin_users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1));
-- ALTER TABLE admin_users ADD COLUMN created_by TEXT;
