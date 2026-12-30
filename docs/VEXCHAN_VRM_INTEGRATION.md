# Vex-chan VRM integration

## Goal

Replace the companion's current SVG-only character with a replaceable, locally loaded VRM avatar. Keep the existing SVG character as a reliable fallback so a missing, unsupported, or invalid model never prevents the companion window from opening.

The character remains a separate desktop companion. It must not be rendered inside the top-centre Island pill or the desktop annotation pointer.

## Model loading and privacy

- Load a model selected by the user from a local file. Do not download models automatically.
- Do not commit user-supplied VRM binaries, model textures, or other creator assets.
- Do not include a locally selected model in GitHub releases or installer resources by default.
- Store the selected model path in the current user's HeyVex application data, not in the repository.
- Keep model loading isolated from the AI gateway. A VRM file is rendered locally and is never sent to an AI provider.
- If a model cannot be read or parsed, show a useful status and retain the SVG fallback.

## Compatibility

The first local test model is MIKKE, which is a VRM 0.x export. The renderer must support both VRM 0.x and VRM 1.0. With `@pixiv/three-vrm`, use the GLTFLoader plugin and apply `VRMUtils.rotateVRM0(vrm)` after loading so VRM 0.x models face the expected direction. Do not assume a VRM 1.0-only implementation can load MIKKE.

The exact Three.js and `@pixiv/three-vrm` versions must be pinned to a mutually compatible pair and verified by the renderer build before release.

## Runtime behavior

- Transparent WebGL canvas; no opaque background.
- Resize with the companion surface and dispose renderer, geometry, materials, textures, and VRM scene resources on unmount/model replacement.
- Pause rendering while the companion window is hidden or the document is not visible.
- Respect reduced-motion and quality settings; keep a lightweight fallback for systems where WebGL is unavailable.
- Keep camera framing configurable for full-body and compact/half-body presentation without distorting model proportions.
- Drive expressions through available VRM expression presets and gracefully ignore missing presets.
- Never assume every model has the same humanoid bones, expressions, spring bones, or metadata.

## Acceptance gates

1. A user can select a local `.vrm` file without placing it in the repository.
2. The selected VRM 0.x MIKKE model loads and faces forward.
3. A VRM 1.0 test model also loads.
4. Missing/corrupt/unsupported files leave the SVG fallback usable and show a non-blocking error.
5. Idle, listening, thinking, speaking, happy, surprised, confused, sad, error, sleeping, pointing, and celebrating states degrade gracefully when a model lacks a matching expression.
6. The renderer is disposed cleanly on model replacement and companion close.
7. The packaged installer contains no MIKKE model bytes.
8. Typecheck, renderer build, and automated tests pass; actual Windows rendering and visual inspection are recorded separately from automated results.

## Current status

This document records the implementation contract. The GitHub branch does not yet contain the VRM renderer or a bundled model. No model has been added to the repository.
