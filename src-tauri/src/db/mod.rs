//! SQLite connection setup and schema migrations.

mod migrations;

use rusqlite::Connection;

use crate::error::AppError;

/// Applies the pragmas the app relies on: WAL journaling, foreign keys and a busy timeout.
pub fn configure(conn: &Connection) -> Result<(), AppError> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;
         PRAGMA busy_timeout = 5000;",
    )?;
    Ok(())
}

/// Brings the schema up to the latest migration.
pub fn migrate(conn: &mut Connection) -> Result<(), AppError> {
    apply_migrations(conn, migrations::MIGRATIONS)
}

/// Runs every migration at or above `PRAGMA user_version` in one transaction, then records the new version.
fn apply_migrations(conn: &mut Connection, migrations: &[&str]) -> Result<(), AppError> {
    let current = conn.pragma_query_value(None, "user_version", |row| row.get::<_, i64>(0))?;
    let latest = i64::try_from(migrations.len()).expect("migration count fits in i64");

    if current > latest {
        return Err(AppError::Internal(format!(
            "database schema version {current} is newer than this app supports ({latest})"
        )));
    }
    if current == latest {
        return Ok(());
    }

    let start = usize::try_from(current).unwrap_or(0);
    let tx = conn.transaction()?;
    for sql in &migrations[start..] {
        tx.execute_batch(sql)?;
    }
    tx.pragma_update(None, "user_version", latest)?;
    tx.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use rusqlite::Connection;

    use super::{apply_migrations, configure, migrate, migrations};
    use crate::error::AppError;

    fn table_exists(conn: &Connection, name: &str) -> bool {
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = ?1",
                [name],
                |row| row.get(0),
            )
            .unwrap();
        count == 1
    }

    fn user_version(conn: &Connection) -> i64 {
        conn.pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap()
    }

    #[test]
    fn migrates_a_fresh_database() {
        let mut conn = Connection::open_in_memory().unwrap();

        migrate(&mut conn).unwrap();

        assert!(table_exists(&conn, "items"));
        assert_eq!(user_version(&conn), migrations::MIGRATIONS.len() as i64);
    }

    #[test]
    fn migrations_are_idempotent() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        migrate(&mut conn).unwrap();

        assert_eq!(user_version(&conn), migrations::MIGRATIONS.len() as i64);
    }

    #[test]
    fn applies_only_pending_migrations() {
        let mut conn = Connection::open_in_memory().unwrap();
        apply_migrations(&mut conn, &["CREATE TABLE first (id INTEGER);"]).unwrap();

        apply_migrations(
            &mut conn,
            &[
                "CREATE TABLE first (id INTEGER);",
                "CREATE TABLE second (id INTEGER);",
            ],
        )
        .unwrap();

        assert!(table_exists(&conn, "second"));
        assert_eq!(user_version(&conn), 2);
    }

    #[test]
    fn a_failed_migration_rolls_back_completely() {
        let mut conn = Connection::open_in_memory().unwrap();

        let result = apply_migrations(
            &mut conn,
            &["CREATE TABLE first (id INTEGER);", "NOT VALID SQL;"],
        );

        assert!(result.is_err());
        assert!(!table_exists(&conn, "first"));
        assert_eq!(user_version(&conn), 0);
    }

    #[test]
    fn rejects_a_schema_newer_than_the_app() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "user_version", 5).unwrap();

        let error = migrate(&mut conn).unwrap_err();

        assert!(matches!(error, AppError::Internal(_)));
    }

    #[test]
    fn configure_enables_foreign_keys() {
        let conn = Connection::open_in_memory().unwrap();

        configure(&conn).unwrap();

        let enabled: i64 = conn
            .pragma_query_value(None, "foreign_keys", |row| row.get(0))
            .unwrap();
        assert_eq!(enabled, 1);
    }
}
