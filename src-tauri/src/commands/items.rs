use tauri::{AppHandle, State};

use crate::error::AppError;
use crate::events::{self, ChangeKind, ItemsChanged};
use crate::items::validate::{validate_new_item, validate_patch};
use crate::items::{Item, ItemPatch, NewItem};
use crate::state::AppState;

#[tauri::command]
pub async fn items_list(state: State<'_, AppState>) -> Result<Vec<Item>, AppError> {
    state.items.list()
}

#[tauri::command]
pub async fn items_get(state: State<'_, AppState>, id: String) -> Result<Item, AppError> {
    state.items.get(&id)
}

#[tauri::command]
pub async fn items_create(
    app: AppHandle,
    state: State<'_, AppState>,
    input: NewItem,
) -> Result<Item, AppError> {
    let input = validate_new_item(input)?;
    let item = state.items.create(input)?;
    events::emit_items_changed(
        &app,
        ItemsChanged {
            kind: ChangeKind::Created,
            id: item.id.clone(),
        },
    );
    Ok(item)
}

#[tauri::command]
pub async fn items_update(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    patch: ItemPatch,
) -> Result<Item, AppError> {
    let patch = validate_patch(patch)?;
    let item = state.items.update(&id, patch)?;
    events::emit_items_changed(
        &app,
        ItemsChanged {
            kind: ChangeKind::Updated,
            id: item.id.clone(),
        },
    );
    Ok(item)
}

#[tauri::command]
pub async fn items_delete(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<(), AppError> {
    state.items.delete(&id)?;
    events::emit_items_changed(
        &app,
        ItemsChanged {
            kind: ChangeKind::Deleted,
            id,
        },
    );
    Ok(())
}
