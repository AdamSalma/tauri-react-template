use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, Runtime};
use ts_rs::TS;

/// Event emitted to every window after a successful item mutation.
pub const ITEMS_CHANGED: &str = "items:changed";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ChangeKind {
    Created,
    Updated,
    Deleted,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ItemsChanged {
    pub kind: ChangeKind,
    pub id: String,
}

/// Emits `items:changed`. A failed emit is logged, not returned, because the write already succeeded.
pub fn emit_items_changed<R: Runtime>(app: &AppHandle<R>, payload: ItemsChanged) {
    if let Err(err) = app.emit(ITEMS_CHANGED, payload) {
        log::warn!("failed to emit {ITEMS_CHANGED}: {err}");
    }
}

/// Shows and focuses the main window. Used when a second instance is launched.
pub fn focus_main_window<R: Runtime>(app: &AppHandle<R>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let result = window
        .unminimize()
        .and_then(|()| window.show())
        .and_then(|()| window.set_focus());
    if let Err(err) = result {
        log::warn!("failed to focus the main window: {err}");
    }
}
