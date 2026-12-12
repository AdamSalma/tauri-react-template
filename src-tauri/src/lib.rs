//! Native shell for the template: plugins, app state and the SQLite item store.

mod commands;
mod db;
mod error;
mod events;
mod items;
mod state;

use std::sync::Arc;

use tauri::{App, Manager, Runtime};
use tauri_plugin_log::{Target, TargetKind};

use crate::items::SqliteItemRepository;
use crate::state::AppState;

/// Starts the Tauri application. Called from `main.rs`.
pub fn run() {
    let mut builder = tauri::Builder::default();

    // The single-instance plugin must be registered first, as its docs require.
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            events::focus_main_window(app);
        }));
    }

    builder = builder
        .plugin(log_plugin())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init());

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_window_state::Builder::default().build());
    }

    builder
        .setup(setup)
        .invoke_handler(tauri::generate_handler![
            commands::app::app_info,
            commands::items::items_list,
            commands::items::items_get,
            commands::items::items_create,
            commands::items::items_update,
            commands::items::items_delete,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Tauri application");
}

/// Logs to stdout and the app log directory, plus the webview console in debug builds.
fn log_plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    let debug = cfg!(debug_assertions);
    let level = if debug {
        log::LevelFilter::Debug
    } else {
        log::LevelFilter::Info
    };

    let mut targets = vec![
        Target::new(TargetKind::Stdout),
        Target::new(TargetKind::LogDir { file_name: None }),
    ];
    if debug {
        targets.push(Target::new(TargetKind::Webview));
    }

    tauri_plugin_log::Builder::new()
        .level(level)
        .targets(targets)
        .build()
}

/// Registers the updater, opens the item database and stores the shared state.
fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    // The updater needs a signing key and endpoints, so it is registered only when configured.
    #[cfg(desktop)]
    {
        if app.config().plugins.0.contains_key("updater") {
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
        }
    }

    let data_dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&data_dir)?;
    let repository = SqliteItemRepository::open(data_dir.join("app.db"))?;
    app.manage(AppState::new(Arc::new(repository)));
    Ok(())
}
