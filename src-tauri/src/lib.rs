use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

const SERVICE_NAME: &str = "Talos";

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Conversation {
    id: String,
    title: String,
    provider: String,
    model: String,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Message {
    id: String,
    conversation_id: String,
    role: String,
    content: String,
    created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct AppSettings {
    provider: String,
    model: String,
}

struct AppState {
    db_path: PathBuf,
    connection: Mutex<Option<Connection>>,
}

fn now_iso() -> String {
    chrono::Utc::now().to_rfc3339()
}

fn open_connection(path: &PathBuf) -> Result<Connection, String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let connection = Connection::open(path).map_err(|error| error.to_string())?;
    connection
        .execute_batch(
            "
            PRAGMA foreign_keys = ON;
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                provider TEXT NOT NULL,
                model TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                role TEXT NOT NULL CHECK(role IN ('system', 'user', 'assistant')),
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
                ON messages(conversation_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_conversations_updated
                ON conversations(updated_at DESC);
            ",
        )
        .map_err(|error| error.to_string())?;
    Ok(connection)
}

fn with_connection<T>(
    state: &tauri::State<AppState>,
    callback: impl FnOnce(&Connection) -> Result<T, String>,
) -> Result<T, String> {
    let mut guard = state.connection.lock().map_err(|_| "Database lock poisoned".to_string())?;
    if guard.is_none() {
        *guard = Some(open_connection(&state.db_path)?);
    }
    callback(guard.as_ref().expect("connection initialized"))
}

#[tauri::command]
fn initialize_database(state: tauri::State<AppState>) -> Result<(), String> {
    with_connection(&state, |_| Ok(()))
}

#[tauri::command]
fn list_conversations(state: tauri::State<AppState>, search: Option<String>) -> Result<Vec<Conversation>, String> {
    with_connection(&state, |connection| {
        let like = format!("%{}%", search.unwrap_or_default());
        let mut statement = connection
            .prepare(
                "
                SELECT id, title, provider, model, created_at, updated_at
                FROM conversations
                WHERE title LIKE ?1
                ORDER BY updated_at DESC
                ",
            )
            .map_err(|error| error.to_string())?;
        let rows = statement
            .query_map(params![like], |row| {
                Ok(Conversation {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    provider: row.get(2)?,
                    model: row.get(3)?,
                    created_at: row.get(4)?,
                    updated_at: row.get(5)?,
                })
            })
            .map_err(|error| error.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
    })
}

#[tauri::command]
fn get_messages(state: tauri::State<AppState>, conversation_id: String) -> Result<Vec<Message>, String> {
    with_connection(&state, |connection| {
        let mut statement = connection
            .prepare(
                "
                SELECT id, conversation_id, role, content, created_at
                FROM messages
                WHERE conversation_id = ?1
                ORDER BY created_at ASC
                ",
            )
            .map_err(|error| error.to_string())?;
        let rows = statement
            .query_map(params![conversation_id], |row| {
                Ok(Message {
                    id: row.get(0)?,
                    conversation_id: row.get(1)?,
                    role: row.get(2)?,
                    content: row.get(3)?,
                    created_at: row.get(4)?,
                })
            })
            .map_err(|error| error.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
    })
}

#[tauri::command]
fn upsert_conversation(state: tauri::State<AppState>, conversation: Conversation) -> Result<(), String> {
    with_connection(&state, |connection| {
        connection
            .execute(
                "
                INSERT INTO conversations (id, title, provider, model, created_at, updated_at)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ON CONFLICT(id) DO UPDATE SET
                    title = excluded.title,
                    provider = excluded.provider,
                    model = excluded.model,
                    updated_at = excluded.updated_at
                ",
                params![
                    conversation.id,
                    conversation.title,
                    conversation.provider,
                    conversation.model,
                    conversation.created_at,
                    conversation.updated_at
                ],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    })
}

#[tauri::command]
fn rename_conversation(state: tauri::State<AppState>, id: String, title: String) -> Result<(), String> {
    with_connection(&state, |connection| {
        connection
            .execute(
                "UPDATE conversations SET title = ?1, updated_at = ?2 WHERE id = ?3",
                params![title, now_iso(), id],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    })
}

#[tauri::command]
fn delete_conversation(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    with_connection(&state, |connection| {
        connection
            .execute("DELETE FROM conversations WHERE id = ?1", params![id])
            .map_err(|error| error.to_string())?;
        Ok(())
    })
}

#[tauri::command]
fn add_message(state: tauri::State<AppState>, message: Message) -> Result<(), String> {
    with_connection(&state, |connection| {
        connection
            .execute(
                "
                INSERT INTO messages (id, conversation_id, role, content, created_at)
                VALUES (?1, ?2, ?3, ?4, ?5)
                ON CONFLICT(id) DO UPDATE SET content = excluded.content
                ",
                params![
                    message.id,
                    message.conversation_id,
                    message.role,
                    message.content,
                    message.created_at
                ],
            )
            .map_err(|error| error.to_string())?;
        connection
            .execute(
                "UPDATE conversations SET updated_at = ?1 WHERE id = ?2",
                params![message.created_at, message.conversation_id],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    })
}

#[tauri::command]
fn update_message(state: tauri::State<AppState>, id: String, content: String) -> Result<(), String> {
    with_connection(&state, |connection| {
        connection
            .execute("UPDATE messages SET content = ?1 WHERE id = ?2", params![content, id])
            .map_err(|error| error.to_string())?;
        Ok(())
    })
}

#[tauri::command]
fn delete_messages_after(state: tauri::State<AppState>, conversation_id: String, message_id: String) -> Result<(), String> {
    with_connection(&state, |connection| {
        let created_at: Option<String> = connection
            .query_row(
                "SELECT created_at FROM messages WHERE id = ?1 AND conversation_id = ?2",
                params![message_id, conversation_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|error| error.to_string())?;
        if let Some(timestamp) = created_at {
            connection
                .execute(
                    "DELETE FROM messages WHERE conversation_id = ?1 AND created_at > ?2",
                    params![conversation_id, timestamp],
                )
                .map_err(|error| error.to_string())?;
        }
        Ok(())
    })
}

#[tauri::command]
fn get_settings(state: tauri::State<AppState>) -> Result<AppSettings, String> {
    with_connection(&state, |connection| {
        let value: Option<String> = connection
            .query_row("SELECT value FROM settings WHERE key = 'app'", [], |row| row.get(0))
            .optional()
            .map_err(|error| error.to_string())?;
        Ok(value
            .and_then(|raw| serde_json::from_str::<AppSettings>(&raw).ok())
            .unwrap_or(AppSettings {
                provider: "openai".to_string(),
                model: "gpt-4.1-mini".to_string(),
            }))
    })
}

#[tauri::command]
fn save_settings(state: tauri::State<AppState>, settings: AppSettings) -> Result<(), String> {
    with_connection(&state, |connection| {
        let value = serde_json::to_string(&settings).map_err(|error| error.to_string())?;
        connection
            .execute(
                "
                INSERT INTO settings (key, value) VALUES ('app', ?1)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value
                ",
                params![value],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    })
}

#[tauri::command]
fn get_api_key(provider: String) -> Result<Option<String>, String> {
    let entry = keyring::Entry::new(SERVICE_NAME, &provider).map_err(|error| error.to_string())?;
    match entry.get_password() {
        Ok(password) => Ok(Some(password)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
fn set_api_key(provider: String, api_key: String) -> Result<(), String> {
    let entry = keyring::Entry::new(SERVICE_NAME, &provider).map_err(|error| error.to_string())?;
    if api_key.trim().is_empty() {
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(error.to_string()),
        }
    } else {
        entry.set_password(api_key.trim()).map_err(|error| error.to_string())
    }
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let mut data_dir = app.path().app_data_dir()?;
            data_dir.push("talos.sqlite3");
            app.manage(AppState {
                db_path: data_dir,
                connection: Mutex::new(None),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            initialize_database,
            list_conversations,
            get_messages,
            upsert_conversation,
            rename_conversation,
            delete_conversation,
            add_message,
            update_message,
            delete_messages_after,
            get_settings,
            save_settings,
            get_api_key,
            set_api_key
        ])
        .run(tauri::generate_context!())
        .expect("error while running Talos");
}
