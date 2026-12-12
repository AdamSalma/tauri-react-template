use std::sync::Arc;

use crate::items::ItemRepository;

/// Shared application state, registered with `app.manage` during setup.
pub struct AppState {
    pub items: Arc<dyn ItemRepository>,
}

impl AppState {
    pub fn new(items: Arc<dyn ItemRepository>) -> Self {
        Self { items }
    }
}
