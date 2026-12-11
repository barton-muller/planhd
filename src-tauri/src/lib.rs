// PlanHD shell. The app itself is the web app in the repo root; this file only hosts it.
// On the desktop a global shortcut brings the window forward with the "What do you need to do?" box focused.
#[cfg(desktop)]
mod google;

// The commit this app was built from, shown in Settings next to the page's own build.
#[cfg(desktop)]
#[tauri::command]
fn shell_build() -> String {
    option_env!("PLANHD_SHELL_BUILD").unwrap_or("dev").chars().take(7).collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = {
        use tauri::Manager;
        use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
        builder
            .plugin(
                tauri_plugin_global_shortcut::Builder::new()
                    .with_handler(|app, _shortcut, event| {
                        if event.state() == ShortcutState::Pressed {
                            if let Some(w) = app.get_webview_window("main") {
                                let _ = w.show();
                                let _ = w.unminimize();
                                let _ = w.set_focus();
                                let _ = w.eval("window.dispatchEvent(new Event('planhd:quick'))");
                            }
                        }
                    })
                    .build(),
            )
            .invoke_handler(tauri::generate_handler![google::google_sign_in, shell_build])
            .setup(|app| {
                // If another program already owns the shortcut, carry on without it.
                let _ = app.global_shortcut().register("CommandOrControl+Shift+Space");
                Ok(())
            })
    };

    builder
        .run(tauri::generate_context!())
        .expect("error while running PlanHD");
}
