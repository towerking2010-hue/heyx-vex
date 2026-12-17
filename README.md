# HeyVex

HeyVex is a Windows-first desktop AI companion and local AI gateway. Its intended direction combines a persistent desktop character and computer-use assistant with a local service that connects to multiple AI providers.

**Current repository status:** active implementation / work in progress. The desktop shell, separate floating companion, local provider gateway, multi-provider chat, persistent local conversation history, basic dictation, system speech playback, and explicit single-screen snapshots are implemented and CI-verified. An initial Windows-only OpenAI tool-calling loop can move/click/scroll/type/press, with a native approval dialog for every action, refreshed screenshots after approved actions, and an emergency stop shortcut. Continuous live screen perception, multi-monitor awareness, persistent agent sessions, long-term memory, scheduled routines, and service integrations are not yet complete. The native Windows input path still needs hands-on runtime verification on Windows. Do not treat the current app as a finished HeyClicky or Skydive replacement.

## Current foundation

- Electron desktop shell with a system-tray entry point.
- React + Vite dashboard.
- Local Express gateway for OpenAI, Anthropic, and Google-compatible routes.
- API-key storage, priority selection, usage counters, and basic failover scaffolding.
- Optional Frellmapi fallback integration.
- Separate always-on-top Vex companion window with a global summon/hide shortcut\n- Text chat through user-provided OpenAI, Anthropic, or Google API keys\n- Locally persisted conversation history with open, delete, and new-chat controls\n- Browser/system speech dictation where supported, plus system text-to-speech playback\n- User-triggered primary-display snapshots sent to the selected multimodal provider\n- Initial Windows computer actions (move, click, scroll, type, limited key presses), currently through OpenAI tool calling\n- Native per-action confirmation, session-level opt-in, refreshed screen feedback after approved actions, and Alt + Shift + Escape emergency stop\n- Vex character component used by the floating companion.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- Windows 10/11 for the primary desktop target

## Security and current limitations

- The local gateway binds to loopback and does not return API-key values through its status endpoints.
- On Windows, the configuration (including API keys) is encrypted with AES-256-GCM and its master key is protected using the current Windows user's DPAPI profile. The encryption is tied to that Windows account. On non-Windows development environments, configuration falls back to local JSON storage.\n- Text conversation history is stored locally as JSON and is not OS-keychain encrypted yet. Do not share the app's user-data directory or its contents.
- Screen snapshots are captured only after an explicit user request or after an individually approved computer action. They are sent to the selected AI provider and are not stored in conversation history.
- Computer control is Windows-only, disabled by default, and limited to OpenAI-compatible tool calling at this stage. Every action requires a native confirmation dialog. `Alt + Shift + Escape` is the emergency stop.
- Windows input injection uses the operating system's input APIs and can be blocked when the target application runs at a higher integrity level. See [Microsoft SendInput documentation](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput).
- These capabilities have passed CI compilation and automated tests, but the packaged desktop experience still requires hands-on testing on Windows.

## Development

```bash
npm install
npm run dev:electron
```

The development command compiles the Electron main process, starts the local gateway, starts Vite, and opens the desktop app.

For dashboard-only work, use `npm run dev`. For the gateway alone, use `npm run dev:server`.

## Build

```bash
npm run typecheck
npm run build
npm run dist:win
```

Packaged artifacts are written to `release/`.

## Local API

The gateway binds to `127.0.0.1` by default and listens on port `8080`. Provider routes are mounted under:

- `/openai/*`
- `/anthropic/*`
- `/google/*`

Dashboard endpoints include `/api/health`, `/api/status`, and `/api/keys`.

The gateway is intended for local use. Do not expose port 8080 to a network or the public internet. A local authentication/token layer and stricter request policy are required before supporting remote access.

## Configuration and secrets

On first launch, HeyVex stores its writable configuration under Electron's per-user application data directory. When running the server directly, it uses `data/config.json` in the project directory. Never commit real API keys. Use `data/config.example.json` as a reference only.

## Project layout

- `components/` — React dashboard components
- `src/main/main.ts` — Electron main process
- `src/server.ts` — local API gateway and dashboard API
- `src/config/` — configuration persistence
- `src/proxy/` — key selection, routing, and provider adapters
- `src/types/` — shared backend types
- `main.tsx` — Vite renderer entry point

## Product roadmap

1. Stabilize the desktop shell, gateway lifecycle, settings, and key management.
2. Add a secure preload bridge and reliable global companion summon/hide behavior.
3. Add voice input/output and conversational sessions.
4. Add opt-in screen capture and visual context.
5. Add permissioned computer-use tools with visible actions, confirmations, and emergency stop.
6. Add diagnostics, request history, tests, and signed Windows packaging.

Features are only considered complete after they work in a packaged Windows build and pass manual verification.

## Security notes

- API keys must never be returned by dashboard/status endpoints.
- Provider credentials are injected by HeyVex; caller-supplied authorization headers and provider key query parameters are stripped.
- The gateway binds to loopback by default.
- Do not add screen capture, input automation, or remote-control behavior without clear user consent and visible controls.

## License

MIT
