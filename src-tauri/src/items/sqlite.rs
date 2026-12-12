use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use rusqlite::{Connection, OptionalExtension, Row, params};
use uuid::Uuid;

use crate::db;
use crate::error::AppError;

use super::model::{Item, ItemPatch, NewItem, now_millis};
use super::repository::ItemRepository;

/// SQLite-backed item store. One connection, guarded by a mutex that is never held across an await.
pub struct SqliteItemRepository {
    conn: Mutex<Connection>,
}

impl SqliteItemRepository {
    /// Opens or creates the database file, then applies pragmas and migrations.
    pub fn open(path: impl AsRef<Path>) -> Result<Self, AppError> {
        Self::from_connection(Connection::open(path)?)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, AppError> {
        Self::from_connection(Connection::open_in_memory()?)
    }

    fn from_connection(mut conn: Connection) -> Result<Self, AppError> {
        db::configure(&conn)?;
        db::migrate(&mut conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    fn connection(&self) -> Result<MutexGuard<'_, Connection>, AppError> {
        self.conn
            .lock()
            .map_err(|_| AppError::Internal("database connection lock was poisoned".into()))
    }
}

fn row_to_item(row: &Row<'_>) -> rusqlite::Result<Item> {
    Ok(Item {
        id: row.get(0)?,
        title: row.get(1)?,
        notes: row.get(2)?,
        done: row.get(3)?,
        created_at: row.get(4)?,
        updated_at: row.get(5)?,
    })
}

fn not_found(id: &str) -> AppError {
    AppError::NotFound(format!("item {id} was not found"))
}

fn find(conn: &Connection, id: &str) -> Result<Option<Item>, AppError> {
    let item = conn
        .query_row(
            "SELECT id, title, notes, done, created_at, updated_at FROM items WHERE id = ?1",
            [id],
            row_to_item,
        )
        .optional()?;
    Ok(item)
}

impl ItemRepository for SqliteItemRepository {
    fn list(&self) -> Result<Vec<Item>, AppError> {
        let conn = self.connection()?;
        let mut statement = conn.prepare(
            "SELECT id, title, notes, done, created_at, updated_at
             FROM items ORDER BY created_at DESC, id DESC",
        )?;
        let items = statement
            .query_map([], row_to_item)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(items)
    }

    fn get(&self, id: &str) -> Result<Item, AppError> {
        let conn = self.connection()?;
        find(&conn, id)?.ok_or_else(|| not_found(id))
    }

    fn create(&self, input: NewItem) -> Result<Item, AppError> {
        let now = now_millis();
        let item = Item {
            id: Uuid::now_v7().to_string(),
            title: input.title,
            notes: input.notes.unwrap_or_default(),
            done: false,
            created_at: now,
            updated_at: now,
        };

        let conn = self.connection()?;
        conn.execute(
            "INSERT INTO items (id, title, notes, done, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                item.id,
                item.title,
                item.notes,
                item.done,
                item.created_at,
                item.updated_at
            ],
        )?;
        Ok(item)
    }

    fn update(&self, id: &str, patch: ItemPatch) -> Result<Item, AppError> {
        let conn = self.connection()?;
        let mut item = find(&conn, id)?.ok_or_else(|| not_found(id))?;

        if let Some(title) = patch.title {
            item.title = title;
        }
        if let Some(notes) = patch.notes {
            item.notes = notes;
        }
        if let Some(done) = patch.done {
            item.done = done;
        }
        // Always move updatedAt forward, even when two writes land in the same millisecond.
        item.updated_at = now_millis().max(item.updated_at + 1);

        conn.execute(
            "UPDATE items SET title = ?2, notes = ?3, done = ?4, updated_at = ?5 WHERE id = ?1",
            params![item.id, item.title, item.notes, item.done, item.updated_at],
        )?;
        Ok(item)
    }

    fn delete(&self, id: &str) -> Result<(), AppError> {
        let conn = self.connection()?;
        let removed = conn.execute("DELETE FROM items WHERE id = ?1", [id])?;
        if removed == 0 {
            return Err(not_found(id));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use tempfile::tempdir;

    use super::*;

    fn new_item(title: &str) -> NewItem {
        NewItem {
            title: title.into(),
            notes: None,
        }
    }

    #[test]
    fn create_then_get_round_trips() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();

        let created = repo
            .create(NewItem {
                title: "Buy milk".into(),
                notes: Some("2 litres".into()),
            })
            .unwrap();

        assert_eq!(created.title, "Buy milk");
        assert_eq!(created.notes, "2 litres");
        assert!(!created.done);
        assert_eq!(created.created_at, created.updated_at);
        assert_eq!(repo.get(&created.id).unwrap(), created);
    }

    #[test]
    fn create_defaults_notes_to_empty() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();

        let created = repo.create(new_item("Plain item")).unwrap();

        assert_eq!(created.notes, "");
    }

    #[test]
    fn list_returns_newest_first() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();
        let first = repo.create(new_item("first")).unwrap();
        std::thread::sleep(Duration::from_millis(2));
        let second = repo.create(new_item("second")).unwrap();

        let ids: Vec<String> = repo
            .list()
            .unwrap()
            .into_iter()
            .map(|item| item.id)
            .collect();

        assert_eq!(ids, vec![second.id, first.id]);
    }

    #[test]
    fn patch_changes_only_the_provided_fields() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();
        let created = repo
            .create(NewItem {
                title: "Write tests".into(),
                notes: Some("unit first".into()),
            })
            .unwrap();

        let updated = repo
            .update(
                &created.id,
                ItemPatch {
                    done: Some(true),
                    ..Default::default()
                },
            )
            .unwrap();

        assert!(updated.done);
        assert_eq!(updated.title, "Write tests");
        assert_eq!(updated.notes, "unit first");
        assert_eq!(updated.created_at, created.created_at);
        assert!(updated.updated_at > created.updated_at);
    }

    #[test]
    fn patch_can_replace_title_and_notes() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();
        let created = repo.create(new_item("old title")).unwrap();

        let updated = repo
            .update(
                &created.id,
                ItemPatch {
                    title: Some("new title".into()),
                    notes: Some("new notes".into()),
                    done: None,
                },
            )
            .unwrap();

        assert_eq!(updated.title, "new title");
        assert_eq!(updated.notes, "new notes");
        assert!(!updated.done);
    }

    #[test]
    fn delete_removes_the_item() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();
        let created = repo.create(new_item("temporary")).unwrap();

        repo.delete(&created.id).unwrap();

        assert!(matches!(repo.get(&created.id), Err(AppError::NotFound(_))));
        assert!(repo.list().unwrap().is_empty());
    }

    #[test]
    fn unknown_ids_report_not_found() {
        let repo = SqliteItemRepository::open_in_memory().unwrap();

        assert!(matches!(repo.get("missing"), Err(AppError::NotFound(_))));
        assert!(matches!(
            repo.update("missing", ItemPatch::default()),
            Err(AppError::NotFound(_))
        ));
        assert!(matches!(repo.delete("missing"), Err(AppError::NotFound(_))));
    }

    #[test]
    fn data_survives_reopening_the_database() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("app.db");
        let created = {
            let repo = SqliteItemRepository::open(&path).unwrap();
            repo.create(new_item("persisted")).unwrap()
        };

        let reopened = SqliteItemRepository::open(&path).unwrap();

        assert_eq!(reopened.get(&created.id).unwrap(), created);
    }
}
