-- Schema do Banco de Dados Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    phone TEXT,
    pin TEXT,
    active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS consumptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 2.00,
    total_price REAL NOT NULL DEFAULT 2.00,
    payment_method TEXT NOT NULL CHECK(payment_method IN ('pix_imediato', 'fiado')),
    status TEXT NOT NULL CHECK(status IN ('pendente', 'pago')),
    paid_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stock_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quantity INTEGER NOT NULL,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Valores padrão
INSERT OR IGNORE INTO settings (key, value) VALUES
('item_price', '2.00'),
('pix_key', 'financeiro@empresa.com'),
('pix_name', 'Responsavel Pelos Picoles'),
('pix_city', 'SAO PAULO'),
('admin_pin', '1234');
