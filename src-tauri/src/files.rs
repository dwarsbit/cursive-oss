//! Moving the bytes of a project's other files, such as images,
//! between the folder and the project in the account
//! (`FileTransfer` in `src/lib/link-sync.ts`). The server keeps each
//! file by the SHA-256 of its bytes, so the same image is sent once.

use crate::account::error_message;
use crate::assets::{asset_url, client, OFFLINE};
use crate::project::{hash_file, resolve, write_atomic};
use sha2::{Digest, Sha256};

/// Sends a file of the folder to the project in the account. A file
/// that changed since it was hashed is not sent: the next sync sends it.
#[tauri::command]
pub async fn link_upload_file(
    app: tauri::AppHandle,
    dir: String,
    path: String,
    project_id: String,
    hash: String,
    content_type: String,
) -> Result<(), String> {
    crate::projects::check_open(&app, &dir)?;
    let (url, token) = asset_url(&project_id, &hash)?;
    let target = resolve(&dir, &path)?;
    let bytes = std::fs::read(&target).map_err(|e| format!("can't read {path}: {e}"))?;
    let digest: String = Sha256::digest(&bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    if digest != hash {
        return Err(format!("{path} changed while it was synced"));
    }
    let response = client()?
        .put(url)
        .bearer_auth(token)
        .header("content-type", content_type)
        .body(bytes)
        .send()
        .await
        .map_err(|_| OFFLINE.to_string())?;
    if !response.status().is_success() {
        return Err(error_message(response).await);
    }
    Ok(())
}

/// Writes a file from the project in the account into the folder.
#[tauri::command]
pub async fn link_download_file(
    app: tauri::AppHandle,
    dir: String,
    path: String,
    project_id: String,
    hash: String,
) -> Result<(), String> {
    crate::projects::check_open(&app, &dir)?;
    let (url, token) = asset_url(&project_id, &hash)?;
    let target = resolve(&dir, &path)?;
    // The folder has these bytes already.
    if target.is_file() && hash_file(&target).ok().as_deref() == Some(hash.as_str()) {
        return Ok(());
    }
    let response = client()?
        .get(url)
        .bearer_auth(token)
        .send()
        .await
        .map_err(|_| OFFLINE.to_string())?;
    if !response.status().is_success() {
        return Err(error_message(response).await);
    }
    let bytes = response.bytes().await.map_err(|_| OFFLINE.to_string())?;
    let digest: String = Sha256::digest(&bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    if digest != hash {
        return Err(format!("{path} arrived damaged; the next sync tries again"));
    }
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("can't create the folder: {e}"))?;
    }
    write_atomic(&target, &bytes).map_err(|e| format!("can't write {path}: {e}"))
}
