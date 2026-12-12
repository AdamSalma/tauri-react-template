//! Ordered schema migrations. Never edit a migration that has shipped; append a new one instead.

/// Migration `n` (0-based) moves the schema from version `n` to version `n + 1`.
pub const MIGRATIONS: &[&str] = &["CREATE TABLE items (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        done INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
    );
    CREATE INDEX idx_items_created_at ON items (created_at);"];
