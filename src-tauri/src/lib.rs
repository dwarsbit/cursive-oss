mod assets;
#[cfg(desktop)]
mod assistant;
#[cfg(desktop)]
mod assistant_server;
#[cfg(desktop)]
mod download;
#[cfg(desktop)]
mod export;
#[cfg(desktop)]
mod files;
#[cfg(desktop)]
mod history;
#[cfg(desktop)]
mod link;
#[cfg(desktop)]
mod pdf;
#[cfg(desktop)]
mod project;
#[cfg(desktop)]
mod projects;
#[cfg(desktop)]
mod search;
mod shortcut;
#[cfg(desktop)]
mod zotero;

/// Opens the system's print window for the app's window. An export
/// puts its pages there, and the print window saves them as a PDF.
#[cfg(desktop)]
#[tauri::command]
fn print_window(window: tauri::WebviewWindow) -> Result<(), String> {
    window.print().map_err(|error| error.to_string())
}

use scholarkit_tauri::{account, crash, links};

/// Which app this is, for the code the Scholarkit apps share (packages/tauri-shared).
const APP: scholarkit_tauri::App = scholarkit_tauri::App {
    name: "Cursive",
    key: "cursive",
    version: env!("CARGO_PKG_VERSION"),
    // Formula's harder questions wait for a free place first.
    slow: &[("/api/math", 40)],
    zotero: false,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    scholarkit_tauri::start(APP);
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    // The desktop app keeps its window's size and place, updates itself, and works on folders:
    // the search index, export, Zotero and the history. The phone app works on the account's
    // projects through the server (the web app's store), is updated by the store, and sign-in
    // comes back to it through its own link.
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(scholarkit_tauri::notify::plugin())
        .manage(std::sync::Arc::new(search_index::Indexes::default()))
        .manage(export::LastExport::default())
        .manage(assistant::Requests::default())
        .invoke_handler(tauri::generate_handler![
            scholarkit_tauri::notify::system_notify,
            search::search_index_hashes,
            search::search_index_update,
            search::search_index_query,
            crash::take_last_crash,
            project::project_load,
            project::project_write_page,
            project::project_create_folder,
            project::project_rename,
            project::project_remove,
            history::project_history_list,
            history::project_history_keep,
            project::project_files,
            project::project_read_file,
            project::project_write_file,
            project::project_open_file,
            projects::projects_list,
            projects::projects_create,
            projects::projects_opened,
            projects::projects_pick,
            projects::projects_rename,
            projects::projects_trash,
            account::account_signed_in,
            account::account_server,
            account::account_sign_in,
            account::account_cancel_sign_in,
            account::account_sign_out,
            links::open_in_browser,
            account::server_request,
            download::server_download,
            assistant::assistant_key_exists,
            assistant::assistant_key_set,
            assistant::assistant_key_delete,
            assistant::assistant_models,
            assistant::assistant_chat,
            assistant::assistant_cancel,
            assistant_server::assistant_turn,
            link::link_load,
            link::link_save,
            link::link_remove,
            files::link_upload_file,
            files::link_download_file,
            zotero::zotero_local_fetch,
            zotero::zotero_key_kept,
            zotero::zotero_cloud_fetch,
            zotero::zotero_key_set,
            zotero::zotero_key_delete,
            zotero::bibtex_pick,
            zotero::bibtex_read,
            print_window,
            export::export_save,
            export::export_reveal,
            pdf::export_pdf,
        ]);
    #[cfg(mobile)]
    let builder = builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_iap::init())
        .plugin(tauri_plugin_haptics::init())
        .invoke_handler(tauri::generate_handler![
            crash::take_last_crash,
            account::account_signed_in,
            account::account_server,
            account::account_sign_in,
            account::account_cancel_sign_in,
            account::account_sign_out,
            links::open_in_browser,
            account::server_request,
            assets::asset_read,
            shortcut::phone::shortcut_take,
        ]);

    builder
        .setup(|app| {
            crash::install(app.handle());
            #[cfg(mobile)]
            account::mobile::install(app.handle());
            #[cfg(mobile)]
            shortcut::phone::install(app.handle());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Cursive");
}
