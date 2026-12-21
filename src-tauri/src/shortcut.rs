//! The app icon's shortcuts on the phone: Quick note.
//!
//! On Android, `res/xml/shortcuts.xml` opens the app at its own address,
//! `com.dwarsbit.cursive:/quick-note`; on the iPhone, a Home Screen quick action does the same.
//! The window asks for it with `shortcut_take`, at start and on the `shortcut` event.

/// The shortcut in one of the app's addresses; none for any other address.
#[cfg(any(mobile, test))]
pub fn parse(url: &url::Url) -> Option<&'static str> {
    (url.scheme() == "com.dwarsbit.cursive" && url.path() == "/quick-note").then_some("quick-note")
}

#[cfg(mobile)]
pub mod phone {
    use super::parse;
    use std::sync::Mutex;
    use tauri::Emitter;

    /// The shortcut that waits for the window.
    static PENDING: Mutex<Option<&'static str>> = Mutex::new(None);

    /// Keeps the shortcut the app is opened with, and tells the window.
    pub fn install(app: &tauri::AppHandle) {
        use tauri_plugin_deep_link::DeepLinkExt;
        // Opened by the shortcut, before the window listened.
        if let Ok(Some(urls)) = app.deep_link().get_current() {
            for url in urls {
                keep(&url);
            }
        }
        let handle = app.clone();
        app.deep_link().on_open_url(move |event| {
            let mut any = false;
            for url in event.urls() {
                any |= keep(&url);
            }
            if any {
                let _ = handle.emit("shortcut", ());
            }
        });
    }

    fn keep(url: &url::Url) -> bool {
        match parse(url) {
            Some(shortcut) => {
                *PENDING.lock().unwrap() = Some(shortcut);
                true
            }
            None => false,
        }
    }

    /// The shortcut that waits, once.
    #[tauri::command]
    pub fn shortcut_take() -> Option<&'static str> {
        PENDING.lock().unwrap().take()
    }
}

#[cfg(test)]
mod tests {
    use super::parse;

    fn shortcut(address: &str) -> Option<&'static str> {
        parse(&url::Url::parse(address).unwrap())
    }

    #[test]
    fn reads_the_quick_note_address() {
        assert_eq!(
            shortcut("com.dwarsbit.cursive:/quick-note"),
            Some("quick-note")
        );
        assert_eq!(shortcut("com.dwarsbit.cursive:/callback?code=1"), None);
        assert_eq!(shortcut("com.dwarsbit.binder:/quick-note"), None);
    }
}
