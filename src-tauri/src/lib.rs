use serde::{Deserialize, Serialize};
use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

const MAX_RECENT_ROOTS: usize = 12;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FileEntry {
    name: String,
    path: String,
    kind: EntryKind,
    extension: Option<String>,
    size: Option<u64>,
    modified: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FileMetadata {
    name: String,
    path: String,
    kind: EntryKind,
    extension: Option<String>,
    size: Option<u64>,
    modified: Option<i64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
enum EntryKind {
    Directory,
    Image,
    Video,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct PersistedState {
    recent_roots: Vec<String>,
    favorites: Vec<String>,
}

#[tauri::command]
async fn select_root_directory(app: AppHandle) -> Result<Option<String>, String> {
    let (tx, mut rx) = tauri::async_runtime::channel(1);

    app
        .dialog()
        .file()
        .set_title("选择素材目录")
        .pick_folder(move |selected| {
            let path = selected.and_then(|path| path.as_path().map(path_to_string));
            let _ = tx.blocking_send(path);
        });

    rx.recv()
        .await
        .ok_or_else(|| "目录选择器已关闭".to_string())
}

#[tauri::command]
fn list_directory(path: String) -> Result<Vec<FileEntry>, String> {
    let directory = require_directory(&path)?;
    let mut entries = Vec::new();

    for item in fs::read_dir(&directory).map_err(|error| error.to_string())? {
        let Ok(item) = item else {
            continue;
        };
        let path = item.path();
        let Ok(file_type) = item.file_type() else {
            continue;
        };

        if file_type.is_dir() {
            entries.push(file_entry(path, EntryKind::Directory));
            continue;
        }

        if !file_type.is_file() {
            continue;
        }

        if let Some(kind) = media_kind(&path) {
            entries.push(file_entry(path, kind));
        }
    }

    entries.sort_by(|left, right| {
        let left_rank = if left.kind == EntryKind::Directory { 0 } else { 1 };
        let right_rank = if right.kind == EntryKind::Directory { 0 } else { 1 };
        left_rank
            .cmp(&right_rank)
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });

    Ok(entries)
}

#[tauri::command]
fn get_file_metadata(path: String) -> Result<FileMetadata, String> {
    let path = require_existing_path(&path)?;
    let kind = if path.is_dir() {
        EntryKind::Directory
    } else {
        media_kind(&path).ok_or_else(|| "不支持的媒体类型".to_string())?
    };
    let entry = file_entry(path, kind);

    Ok(FileMetadata {
        name: entry.name,
        path: entry.path,
        kind: entry.kind,
        extension: entry.extension,
        size: entry.size,
        modified: entry.modified,
    })
}

#[tauri::command]
fn get_recent_roots() -> Result<Vec<String>, String> {
    Ok(read_state()?.recent_roots)
}

#[tauri::command]
fn save_recent_root(path: String) -> Result<Vec<String>, String> {
    let directory = require_directory(&path)?;
    let normalized = path_to_string(&directory);
    let mut state = read_state()?;

    state.recent_roots.retain(|item| item != &normalized);
    state.recent_roots.insert(0, normalized);
    state.recent_roots.truncate(MAX_RECENT_ROOTS);
    write_state(&state)?;

    Ok(state.recent_roots)
}

#[tauri::command]
fn get_favorites() -> Result<Vec<String>, String> {
    Ok(read_state()?.favorites)
}

#[tauri::command]
fn toggle_favorite(path: String) -> Result<Vec<String>, String> {
    let directory = require_directory(&path)?;
    let normalized = path_to_string(&directory);
    let mut state = read_state()?;

    if state.favorites.iter().any(|item| item == &normalized) {
        state.favorites.retain(|item| item != &normalized);
    } else {
        state.favorites.push(normalized);
        dedupe_preserving_order(&mut state.favorites);
    }

    write_state(&state)?;
    Ok(state.favorites)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            select_root_directory,
            list_directory,
            get_file_metadata,
            get_recent_roots,
            save_recent_root,
            get_favorites,
            toggle_favorite
        ])
        .run(tauri::generate_context!())
        .expect("error while running native media browser");
}

fn file_entry(path: PathBuf, kind: EntryKind) -> FileEntry {
    let metadata = fs::metadata(&path).ok();

    FileEntry {
        name: path
            .file_name()
            .map(|value| value.to_string_lossy().into_owned())
            .unwrap_or_else(|| path_to_string(&path)),
        path: path_to_string(&path),
        kind,
        extension: extension(&path),
        size: metadata
            .as_ref()
            .and_then(|value| if value.is_file() { Some(value.len()) } else { None }),
        modified: metadata.as_ref().and_then(modified_seconds),
    }
}

fn require_existing_path(path: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(path);
    if !path.exists() {
        return Err("路径不存在".to_string());
    }
    Ok(path)
}

fn require_directory(path: &str) -> Result<PathBuf, String> {
    let path = require_existing_path(path)?;
    if !path.is_dir() {
        return Err("路径不是目录".to_string());
    }
    Ok(path)
}

fn media_kind(path: &Path) -> Option<EntryKind> {
    let extension = extension(path)?;
    match extension.as_str() {
        "avif" | "bmp" | "gif" | "heic" | "jpeg" | "jpg" | "png" | "tif" | "tiff" | "webp" => {
            Some(EntryKind::Image)
        }
        "avi" | "m4v" | "mkv" | "mov" | "mp4" | "mpeg" | "mpg" | "webm" => Some(EntryKind::Video),
        _ => None,
    }
}

fn extension(path: &Path) -> Option<String> {
    path.extension()
        .map(|value| value.to_string_lossy().to_lowercase())
}

fn modified_seconds(metadata: &fs::Metadata) -> Option<i64> {
    metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs() as i64)
}

fn path_to_string(path: impl AsRef<Path>) -> String {
    path.as_ref().to_string_lossy().into_owned()
}

fn state_file() -> Result<PathBuf, String> {
    let base = dirs::config_dir().ok_or_else(|| "无法定位系统配置目录".to_string())?;
    Ok(base.join("PaneView").join("state.json"))
}

fn read_state() -> Result<PersistedState, String> {
    let path = state_file()?;
    if !path.exists() {
        return Ok(PersistedState::default());
    }

    let raw = fs::read_to_string(path).map_err(|error| error.to_string())?;
    serde_json::from_str(&raw).map_err(|error| error.to_string())
}

fn write_state(state: &PersistedState) -> Result<(), String> {
    let path = state_file()?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let raw = serde_json::to_string_pretty(state).map_err(|error| error.to_string())?;
    fs::write(path, raw).map_err(|error| error.to_string())
}

fn dedupe_preserving_order(items: &mut Vec<String>) {
    let mut seen = HashSet::new();
    items.retain(|item| seen.insert(item.clone()));
}
