# Talos Architecture

Talos is split into a small set of layers so providers, storage, and desktop APIs can evolve without forcing UI rewrites.

## Runtime

The desktop app runs in Tauri. React renders inside the webview, while privileged operations are exposed as Tauri commands:

- SQLite database initialization and chat persistence
- API key reads/writes through the operating-system credential vault
- Settings persistence

During browser-only development, the same bridge falls back to `localStorage` so UI work remains fast. The production path is the Tauri command backend.

## Frontend Layers

- `src/components`: Sidebar, chat view, markdown renderer, and settings modal
- `src/store/chatStore.ts`: Zustand state machine for conversation loading, sending, streaming, stop, regenerate, and settings
- `src/lib/providers.ts`: Provider abstraction for streaming chat completions
- `src/lib/desktop.ts`: Typed bridge between React and Tauri commands

## Provider Abstraction

The provider layer exposes one function:

```ts
streamChatCompletion(request)
```

Each provider adapter receives normalized messages and emits text deltas through `onToken`. Adding a provider requires:

1. Add provider metadata to `providers`.
2. Add an adapter that converts Talos messages to that provider's request shape.
3. Route the provider ID in `streamChatCompletion`.

OpenAI and OpenRouter use an OpenAI-compatible streaming adapter. Anthropic and Gemini have dedicated adapters.

## Data Model

SQLite tables:

```sql
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('system', 'user', 'assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

Settings are stored separately from chat records. API keys are never stored in SQLite.

## Security Model

Provider API keys are stored under the `Talos` service name in the platform credential vault. The webview never reads keys from environment files. The Tauri content security policy restricts network calls to the supported provider domains.

Local development fallback storage is for browser preview only. Production desktop builds use Tauri commands and the app data directory.

## Packaging

`src-tauri/tauri.conf.json` configures:

- Vite dev and build commands
- Windows window sizing
- CSP provider allowlist
- MSI and NSIS installer targets

`.github/workflows/build.yml` verifies lint/build and uploads Windows installer artifacts from Tauri.
