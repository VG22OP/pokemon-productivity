// Declares the shell's commands so each gets an `allow-...` permission; capabilities/pokefocus.json grants them to
// PokeFocus's own pages only.
fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&[
        "get_pet_out",
        "set_pet_out",
        "get_pet_scale",
        "set_pet_scale",
        "pet_returned",
        "set_pet_rect",
        "set_interactive",
        "report_status",
        "set_session",
    ])))
    .expect("the Tauri build step failed");
}
