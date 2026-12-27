# Rebuild the browser dependencies

Use the public LuminaryLabs-Dev/NexusEngine branch 0.0.7 pinned to ca2a2584b3d173b245a11101ecf7abd0c8fd968b as a sibling folder called engine. Its release constants still say 0.0.5. Install three@0.185.0 and esbuild@0.25.12 in the build environment. From the project root put the esbuild executable on PATH and run `sh tools/bundle.sh`. The optional configured-scene host is external and never opened. The campaign installs its own game services and uses the engine Sequence API. The checked-in bundles and accompanying licenses allow the static host to work without npm downloads or CDN scripts.

The original instrumental march is a 46-second Sound composition rendered to MP3 for browser playback. Runtime effect cues use Web Audio.

## Acceptance runs

Run the following commands from the repository root.

```sh
(cd cavalry-of-rome && npm test)
node tools/traverse.mjs frontier
node tools/traverse.mjs conquest
node tools/traverse.mjs veteran
python3 tools/browser_check.py
```

The traversals submit public orders including the same delegated choices offered in the UI. Frontier and Veteran select the open site with the highest map index. Conquest selects the lowest, attacking every optional site before the capital. Retry count includes discarded chapter attempts. Battles and rounds in the final ledger exclude those discarded attempts.

Browser checks use Python Playwright with an installed Chromium. Set CHROMIUM to a compatible Chromium executable if needed. Pass webgpu, webgl or fallback to select one run. CAPTURE can point to an existing folder for optional review images. The checks use a temporary local HTTP host and a fresh context. They do not connect to a production multiplayer server. Software-backed graphics checks establish functional coverage only.
