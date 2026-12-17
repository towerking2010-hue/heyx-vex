# HeyVex parity and verification matrix

This matrix tracks the product direction researched from HeyClicky and Skydive. It separates implemented code from runtime-verified behaviour. A feature is not complete just because its UI exists.

| Product area | Target capability | HeyVex status | Verification still required |
|---|---|---|---|
| Desktop shell | Tray, startup, global summon, persistent top-centre pill | Implemented foundation; automated checks pending | Install and manually test top-centre placement, hover expansion, focus, and multi-monitor behaviour on Windows |
| Companion quick peek | Compact pill, hover expansion, quick ask, provider status, recent chats, open workspace | Implemented in renderer and Electron window sizing | Test hover/focus transitions, prompt handoff, collapse timing, and accessibility in packaged app |
| Chat workspace | Provider selection, chat, saved history, new/open/delete | Implemented foundation | Test persistence and failure recovery in packaged app |
| Voice | Dictation and spoken assistant replies | Basic implementation | Test supported Windows speech services, interruption, language coverage |
| Screen understanding | User-triggered primary-display screenshot | Implemented | Test display permissions, scaling, and privacy indicators |
| Live perception | Continuous screen/video stream and low-latency voice | Not implemented | Design and build a permissioned streaming session |
| Computer operation | Mouse, click, scroll, type, limited key presses | Initial Windows-only implementation | Manual testing on real Windows apps, focus, DPI, elevated-app limits |
| Computer safety | Per-action native approval, emergency stop, action limit | Implemented foundation | Test cancellation and emergency stop during pending/active actions |
| Visual guidance | Click-through circles, rectangles, arrows, labels | Initial implementation | Test alignment across DPI settings; add anchoring and multi-monitor support |
| Persistent agents | Named agents, independent task queues, progress, pause/cancel/retry | Not implemented | Design agent runtime and durable task state; pill currently has no persistent task cards |
| Memory | Editable long-term and agent-specific memory | Not implemented | Define consent, inspection, editing, and deletion model |
| Routines | Scheduled recurring tasks | Not implemented | Build scheduler, run history, pause/resume controls |
| Browser and integrations | Browser sessions, MCP, connected services | Not implemented | Build permissioned connectors and browser control |
| Privacy | Local-only gateway, secret-safe status endpoints, Windows DPAPI config encryption | Implemented foundation | Encrypt conversation history; audit local IPC and file permissions |
| Packaging | Windows installer and generated platform icons | CI packaging succeeds | Install and launch the artifact manually; verify update/uninstall paths |

## Current safety boundaries

- Computer control is off by default.
- Mouse and keyboard actions require individual native approval.
- A maximum of four computer actions are executed per assistant turn.
- A fresh screenshot is captured after each approved computer action.
- Screen annotations require a screenshot explicitly shared in the current chat; they do not require mouse/keyboard control.
- The annotation overlay is click-through and can be cleared with Alt + Shift + O.
- Alt + Shift + Escape disables computer control and clears the overlay.
- Screen snapshots are not persisted in conversation history.

## Verification evidence

The GitHub Actions workflow runs on Linux and Windows. It performs TypeScript checks, automated tests, icon generation, and builds the application. The Windows job additionally creates an Electron Windows installer and uploads it as a short-lived artifact.

This verifies compilation, unit-level behaviour, Windows DPAPI round-tripping, and installer packaging. It does **not** prove that desktop capture, mouse/keyboard injection, voice, overlays, or the installed application behave correctly on a user's actual Windows desktop. Those require manual runtime testing.

## Completion standard

A capability moves to complete only after:

1. Its implementation is present and has a clear permission boundary.
2. Automated tests cover validation, failure paths, and state transitions where practical.
3. Linux/Windows CI passes where the platform is supported.
4. The packaged application is installed and manually exercised on the target OS.
5. The user can see, interrupt, disable, and recover from the feature.
