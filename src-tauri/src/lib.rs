// PlanHD shell. The app itself is the web app in the repo root; this file only hosts it.
// Native features (menu-bar timer, widgets, Mail.app and Calendar.app bridge, usage stats) are added here later as plugins and commands.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running PlanHD");
}
