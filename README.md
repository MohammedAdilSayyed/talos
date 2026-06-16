# Talos

Talos is a Windows desktop AI chat client built with Tauri, React, TypeScript, Vite, TailwindCSS, Zustand, SQLite, secure API key storage, React Markdown, and streaming provider integrations.

It is designed as a production-ready MVP for a private ChatGPT Desktop-style workflow: conversations are local, API keys are never written to SQLite, and provider support is isolated behind a typed abstraction.

## Features

- ChatGPT-style desktop interface with sidebar conversations and a focused chat canvas
- Multiline input, markdown rendering, GitHub-flavored markdown, and code highlighting
- Streaming responses with stop and regenerate controls
- Providers: OpenAI, Anthropic, Gemini, and OpenRouter
- Provider/model settings with API key validation
- Local conversation persistence in SQLite
- Secure API key storage through the operating-system credential vault
- New, rename, delete, search, and auto-title chats
- Tauri packaging configuration for Windows MSI and NSIS installers
- GitHub Actions workflow for build verification and Windows artifacts

## Tech Stack

- Tauri 2 desktop shell
- React 19, TypeScript, Vite
- TailwindCSS
- Zustand
- SQLite persistence
- `better-sqlite3` and `keytar` included for Node-native desktop parity and future sidecar/runtime use
- Rust/Tauri command backend for the production desktop bridge
- React Markdown, Remark GFM, Highlight.js

## Development

Install dependencies:

```bash
npm install
```

Run the web UI:

```bash
npm run dev
```

Run the Tauri desktop app:

```bash
npm run tauri:dev
```

Build the frontend:

```bash
npm run build
```

Lint:

```bash
npm run lint
```

Build a Windows installer:

```bash
npm run tauri:build
```

Tauri requires the Rust toolchain and Windows build tooling for desktop builds. The frontend build and lint tasks run with Node alone.

## Configuration

Provider keys are managed in the app settings modal. In production, keys are saved through Tauri commands into the OS credential vault and are never persisted to SQLite.

The `.env.example` file documents public environment variables only. Do not put provider keys in `.env` files for production use.

## Architecture

Talos has four main layers:

- UI: React components for sidebar, settings, markdown messages, and chat composition
- State: Zustand store coordinates conversations, messages, active provider/model, streaming, stop, and regenerate behavior
- Provider clients: a small abstraction normalizes OpenAI-compatible, Anthropic, Gemini, and OpenRouter streaming responses
- Desktop bridge: the React app calls Tauri commands for SQLite persistence and credential-vault access

See [docs/architecture.md](docs/architecture.md) for the full architecture notes and data model.

## Security

- API keys are not stored in SQLite
- `.env` and local database files are ignored by Git
- The Tauri content security policy limits remote connections to supported provider APIs
- Local chat data is stored in the app data directory, not in the repository
- The provider layer sends keys only to the selected provider endpoint

## Roadmap

- Add import/export for conversations
- Add model metadata sync from providers
- Add app updater and signed releases
- Add token accounting and per-chat system prompts
- Add local redaction controls for sensitive prompts
- Add sidecar-backed `better-sqlite3`/`keytar` runtime parity for teams that want a Node-native desktop service boundary

## Release Builds

The GitHub Actions workflow builds and lints the frontend on every push and pull request. On Windows it also runs the Tauri build and uploads installer artifacts.

To publish signed installers, add Tauri signing and Windows certificate secrets to the repository and extend `.github/workflows/build.yml`.
