# HeyVex

HeyVex is a Windows-first desktop AI companion and local AI gateway. Its intended product direction combines HeyClicky's persistent companion and agent workspace with Skydive-style real-time computer operation.

**Status: active development, not a finished HeyClicky/Skydive replacement.** The current branch contains a working foundation for the desktop shell, local provider gateway, chat, local conversation history, basic voice, screen snapshots, and an initial permissioned Windows computer-action loop. Live continuous screen perception, a full agent system, integrations, and several desktop-companion experiences remain to be built. The native input path and packaged installer still require hands-on Windows verification.

## Implemented foundation

- Electron desktop shell with a system-tray entry point.
- Persistent always-on-top top-centre Vex pill, with hover expansion, quick ask, recent-chat navigation, and a global summon/hide shortcut.
- Expanded pill panel with provider readiness, workspace launch, and recent conversation shortcuts.
- React + Vite dashboard and local Express gateway.
- OpenAI, Anthropic, and Google provider adapters with user-supplied API keys.
- OpenAI-compatible endpoint support for services such as OpenRouter, Groq, Together, and local OpenAI-compatible gateways; arbitrary bearer-token formats are accepted.
- Key priority, usage counters, quota-aware selection, and basic failover.
- Local conversation history with new-chat, open, and delete controls.
- Basic dictation using the system/browser speech service where supported.
- System text-to-speech playback for assistant replies.
- Explicit primary-display screenshots sent to the selected multimodal provider.
- Click-through desktop annotations: circles, rectangles, arrows, and short labels, positioned from screenshot coordinates; clear with Alt + Shift + O.
- Windows computer actions: move, click, scroll, type, supported keys, bounded drag, and allowlisted modifier shortcuts.
- Persistent local text-agent task queue with start, pause, resume, cancel, completion, error state, and restart recovery.
- Editable user memory entries that are included as context in new text-agent tasks.
- MCP Streamable HTTP connector registry with encrypted credential storage on Windows, endpoint validation, tool discovery, and explicit user-initiated tool calls.
- Recurring routines with bounded intervals; due routines enqueue and run text-agent tasks, with a two-task concurrency limit.
- Original SVG Vex-chan remains the fallback character. The floating companion now has an optional local VRM renderer with a user-selected avatar stored in browser-local IndexedDB; models are not downloaded, committed, or sent to AI providers.
- OpenAI tool-calling loop for computer actions, with a native approval dialog for each action.
- Fresh screenshot capture after each approved action, so the model can inspect the result before proposing the next action.
- Session-level computer-control opt-in and the Alt + Shift + Escape emergency stop.
- Windows configuration, conversation history, agent tasks, and memory encryption using AES-256-GCM with a master key protected by the current user's DPAPI profile.
- CI tests for configuration persistence, key selection, quota enforcement, and computer-action validation.

## Vex-chan local VRM avatar

The expanded HeyVex Island greeting includes a **Load VRM** control. Choose a `.vrm` file from your PC; HeyVex stores that file locally in the companion's IndexedDB and loads it in a transparent Three.js canvas. The model is not uploaded to GitHub, sent to an AI provider, or included in the installer. You can replace it at any time with **Change model**. If loading fails or WebGL is unavailable, the existing SVG character remains the fallback. The collapsed Island remains separate from the avatar; the VRM appears only when the Island panel is expanded.

The renderer uses `@pixiv/three-vrm` and applies the VRM 0.x orientation correction, so the first local MIKKE test model can be tried without converting or redistributing it. This feature still needs a real Windows test with MIKKE and a separate VRM 1.0 model before it can be called verified. See [the integration requirements](docs/VEXCHAN_VRM_INTEGRATION.md).

## Known gaps

- No continuous live video/screen stream or low-latency real-time audio session yet.
- Computer use is Windows-only and the chat tool-calling loop is currently OpenAI-only. Drag and allowlisted modifier shortcuts are supported; multi-monitor targeting and robust active-window awareness are not.
- Computer actions are limited to four per assistant turn and require individual approval.
- Windows input injection may be blocked by Windows integrity-level boundaries when the target app is elevated.
- Voice input depends on the installed speech-recognition service and may not be available in every Electron/runtime configuration.
- On Windows, conversation and workspace JSON files are encrypted at rest through DPAPI-protected AES-256-GCM. Non-Windows development currently stores these files as plaintext JSON. Screenshots are not saved in conversation history.
- Non-Windows configuration currently falls back to local JSON storage rather than OS-backed encryption.
- Background agents currently perform single-turn text tasks through a configured provider; they cannot yet call desktop/browser tools, split work into subagents, or autonomously recover a failed provider request. Saved memory is user-authored and editable, not automatically inferred. Routines enqueue text tasks on a local 30-second scheduler; they do not run while HeyVex is closed. MCP connectors can be managed and their tools invoked explicitly from the Connectors workspace, but those tools are not yet exposed to the chat agent as automatic tool calls. Annotations are screenshot-relative and lack scroll anchoring and multi-monitor support.
- The new top-centre pill is the primary companion surface, but it is an original HeyVex implementation rather than a pixel-perfect HeyClicky recreation; the old companion component remains as legacy code.

## Download the Windows desktop app

The Windows installer is built by the **Verify HeyVex** GitHub Actions workflow. To download it:

1. Open the repository's [Actions page](https://github.com/towerking2010-hue/heyx-vex/actions/workflows/verify.yml).
2. Open the newest successful **Verify HeyVex** run on the `cleanup/stabilize-foundation` branch (or the release branch when one is published).
3. Scroll to **Artifacts** and download `heyvex-windows-installer`.
4. Extract the downloaded ZIP and run the included `.exe` installer. Choose the install location; the installer creates Start Menu and desktop shortcuts.
5. Launch **HeyVex**. The top-centre pill should appear; use **Alt + Shift + V** to show or hide it. Open the full workspace from the pill.

GitHub Actions artifacts are temporary downloads, not permanent releases. The workflow now retains them for 30 days. The installer is currently unsigned, so Windows SmartScreen may show an unknown-publisher warning. Only install builds downloaded from this repository's own Actions run. A successful CI package confirms that the installer was produced; it does not replace a real install-and-launch test on the target PC.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- Windows 10/11 for the primary desktop target

## Development

```bash
npm install
npm run dev:electron
```

The development command generates desktop icons, compiles the Electron main process, starts the local gateway, starts Vite, and opens the desktop app.

For dashboard-only work, use npm run dev. For the gateway alone, use npm run dev:server.

## Build and package

```bash
npm run typecheck
npm test
npm run build
npm run dist:win
```

Platform packaging commands are npm run dist:win, npm run dist:mac, and npm run dist:linux. Icons are generated by npm run generate:icons without external image dependencies. Packaged artifacts are written to release/.

## Local API

The gateway binds to 127.0.0.1 by default and listens on port 8080. Provider routes are mounted under:

- /openai/*
- /anthropic/*
- /google/*

Dashboard endpoints include /api/health, /api/status, /api/config, /api/keys, /api/conversations, /api/conversations/:id, and /api/connectors. MCP connector endpoints support registration, tool discovery, and user-initiated tool calls.

The gateway is intended for local use. Do not expose port 8080 to a network or the public internet. A local authentication/token layer and stricter request policy are required before supporting remote access.

## Configuration and secrets

On first launch, HeyVex stores writable configuration under Electron's per-user application data directory. On Windows, provider credentials are encrypted at rest with AES-256-GCM; the encryption key is protected by DPAPI for the current Windows user. The encrypted configuration cannot be moved to a different Windows user account and expected to decrypt. On non-Windows development environments, configuration falls back to local JSON storage.

When running the server directly, it uses data/config.json in the project directory. Never commit real API keys. Use data/config.example.json as a reference only.

On Windows, conversation history, workspace data, and connector credentials are encrypted at rest using the DPAPI-protected local data vault. On non-Windows development platforms, these files use plaintext JSON. Do not share the app's user-data directory or its contents.

## Agent workspace

Open **Agents & memory** in the desktop workspace to create text-agent tasks, edit saved context, and define recurring routines. Tasks are persisted in the local workspace file and recover to a retryable queued state after an interrupted run. A task uses an enabled OpenAI, Anthropic, or Google provider key and includes the most recent 30 saved memory entries as context. The worker runs at most two tasks concurrently. It is text-only: it does not browse, open files, or operate the desktop. Scheduled routines create these same tasks while the gateway is running.

On Windows, conversation and workspace files are encrypted with AES-256-GCM. The encryption key is protected using Windows DPAPI for the current user account. On non-Windows development platforms, the codec deliberately falls back to plaintext JSON and should not be treated as equivalent protection.

## Project layout

- components/ — React dashboard and chat components
- src/main/ — Electron main process and isolated preload bridge
- src/server.ts — local API gateway and dashboard API
- src/config/ — configuration persistence and Windows encryption
- src/conversations/ — local conversation history
- src/automation/ — Windows input driver and action validation
- src/proxy/ — key selection, routing, and provider adapters
- src/types/ — shared backend and renderer types
- scripts/generate-icons.mjs — dependency-free platform icon generator

## Product roadmap

See [docs/HEYVEX_PARITY_MATRIX.md](docs/HEYVEX_PARITY_MATRIX.md) for the current feature-by-feature status and verification requirements.

1. Complete manual Windows verification of the packaged desktop shell, companion, gateway, DPAPI storage, and computer input.
2. Refine the top-centre pill interaction, add task/activity cards, and test hover, focus, multi-monitor placement, and workspace handoff in the packaged Windows app.
3. Add low-latency conversational voice, interruption, voice selection, and robust dictation.
4. Replace isolated snapshots with opt-in continuous screen perception and a visible pause/stop control.
5. Expand computer use with drag, safe key combinations, active-window context, multi-monitor support, and visible action progress.
6. Build persistent specialised agents with task progress, cancellation, retries, agent-specific context, and scheduled routines.
7. Add editable long-term memory, browser automation, MCP connections, and supported service integrations.
8. Encrypt local conversation history, add diagnostics/audit controls, and finish accessibility and responsive UI work.

A feature is only considered complete when its implementation exists, its build passes, and it has been tested in the packaged desktop application. A UI placeholder or successful TypeScript build alone is not completion.

## Security rules

- API keys must never be returned by dashboard/status endpoints.
- Provider credentials are injected by HeyVex; caller-supplied authorization headers and provider key query parameters are stripped.
- The gateway binds to loopback by default.
- Computer control is off by default. Every mouse/keyboard action requires native user approval; Alt + Shift + Escape disables it and clears the overlay. Alt + Shift + O clears annotations independently.
- Screen snapshots are captured only on explicit request or after an approved computer action, then sent to the selected AI provider. They are not written to conversation history. Annotations can be generated from a screenshot the user has explicitly shared, without enabling mouse/keyboard control.
- Do not add screen capture, input automation, or remote-control behavior without clear user consent and visible controls.

## License

MIT


## AI provider compatibility

HeyVex has no mandatory paid AI subscription. Add a key for a supported native provider, or configure the OpenAI-compatible adapter with the provider's HTTPS API base URL and key. The adapter uses the Chat Completions API and Bearer authentication, so it can work with many compatible hosted providers and local gateways. You must select a model name supported by that endpoint in the chat model selector. Compatibility is protocol-based, not universal: providers with proprietary request formats, special authentication, or incompatible streaming/tool schemas need a dedicated adapter. API providers may charge for usage even though HeyVex itself is free; local models can avoid hosted inference charges.

## MCP connectors

Open **Connectors** in the workspace to register an MCP Streamable HTTP server, optionally with a Bearer token, discover its tools, and run a tool explicitly. Only add services you trust. Connector tools may read, modify, or delete information in the connected service. HeyVex does not execute downloaded plugin code: this first connector layer speaks the MCP HTTP protocol and keeps tool execution behind a user click. Connector credentials are included in the Windows-encrypted workspace vault. The chat agent does not yet autonomously select or call these connector tools.
