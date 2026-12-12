use crate::error::AppError;

use super::model::{Item, ItemPatch, NewItem};

/// Storage contract for items. Implementations must be safe to share across threads.
pub trait ItemRepository: Send + Sync {
    /// Returns every item, newest first.
    fn list(&self) -> Result<Vec<Item>, AppError>;

    /// Returns the item with the given id, or `NotFound`.
    fn get(&self, id: &str) -> Result<Item, AppError>;

    /// Stores a new item. Input is expected to be validated already.
    fn create(&self, input: NewItem) -> Result<Item, AppError>;

    /// Applies a partial update and bumps `updated_at`. Returns `NotFound` for unknown ids.
    fn update(&self, id: &str, patch: ItemPatch) -> Result<Item, AppError>;

    /// Removes the item, or returns `NotFound` for unknown ids.
    fn delete(&self, id: &str) -> Result<(), AppError>;
}
