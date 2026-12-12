fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "app_info",
            "items_list",
            "items_get",
            "items_create",
            "items_update",
            "items_delete",
        ]),
    ))
    .expect("failed to run tauri-build");
}
