//! Item storage: the domain model, the repository contract and its SQLite implementation.

pub mod model;
pub mod repository;
pub mod sqlite;
pub mod validate;

pub use model::{Item, ItemPatch, NewItem};
pub use repository::ItemRepository;
pub use sqlite::SqliteItemRepository;
