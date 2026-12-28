# Rebuild the browser dependencies

Use the project’s approved NexusEngine 0.0.7 source as a sibling folder called engine. Its release constants report 0.0.7. Install three@0.185.0 and esbuild@0.25.12 in the build environment. From the project root put the esbuild executable on PATH and run `sh tools/bundle.sh`. The optional configured-scene host is external and never opened. The campaign installs its own game services and uses the engine Sequence API. The checked-in bundles and accompanying licenses allow the static host to work without npm downloads or CDN scripts.

The campaign ships eight short original music loops and twelve source clips for ambience and events under imperium/sound. The Web Audio mixer controls the music, ambience and effects buses, pitch variations, positional panning, voice caps, loop crossfades, muting and night compression. The earlier march remains for compatibility.

## Acceptance runs

Run the following commands from the repository root.

```sh
(cd cavalry-of-rome && npm test)
node tools/traverse.mjs frontier
node tools/traverse.mjs conquest
node tools/traverse.mjs veteran
python3 tools/browser_check.py
python3 tools/qualify.py webgl journeys regions
python3 tools/qualify.py webgpu journeys
```

The traversals submit public orders including the same delegated choices offered in the UI. Frontier and Veteran select the open site with the highest map index. Conquest selects the lowest, attacking every optional site before the capital. Retry count includes discarded chapter attempts. Battles and rounds in the final ledger exclude those discarded attempts.

Browser checks use Python Playwright with an installed Chromium. Set CHROMIUM to a compatible Chromium executable if needed. Pass webgpu, webgl or fallback to select one run. CAPTURE can point to an existing folder for optional review images. The checks use a temporary local HTTP host and a fresh context. They do not connect to a production multiplayer server. Software-backed graphics checks establish functional coverage only.

The checkpoint generator in fixtures.mjs plays the game through its public commands. It validates every state by writing and reading a save before Chromium uses it. The journeys check exercises a two-hex charge, a capture with reload, the last battle of Latium, credits and title. Use charge or ending to isolate a single sequence. The regions check loads one legal map per theater, measures province labels, then marches into each corresponding battle. Keep test states outside the deployed folder.

GameHost.stats() reports counts and submission time for the last rendered frame. frameMs is a smoothed software interval with outlier clipping. It is null with motion disabled. submitMs covers CPU submission only. No GPU timer or device certification is implied.

## Blender checks

[Rebuild the gallery or re-export the master](../art/README.md). The browser loads the three archives from the same origin. Run `python tools/zoom_check.py` for close views of the Sabine Road and Tibur, a return to normal detail, and a deliberately interrupted download in a fresh Chromium process. Run with `--download-only` to repeat only that failure case. Set CAPTURE for optional screenshots. The test checks the actual canvas resolution and submitted triangles in addition to the active detail setting. The regions and journeys runs also check for all three mesh archives. The scene counters report available models in each archive. The instance count records placements when Blender geometry is active and counts component meshes in the primitive fallback.

On a shared software renderer, run each browser suite separately. To repeat selected theaters, set THEATERS to a comma-separated list of one-based chapter numbers for the regions test. For example, `THEATERS=9,10,11,12 python tools/qualify.py webgpu regions` checks the last four maps and their first engagements.

## War council and battlefield checks

Run `node tools/traverse.mjs conquest --council=0` and `node tools/traverse.mjs veteran --council=1` to issue all first and all second orders respectively. Omit the last flag for the original no-choice routes.

`python tools/commander_check.py webgpu` starts a campaign, chooses, revokes and changes the first order, reloads, takes the Wedge into Tibur and tests the route forecast, close camera and locked journal. Use `webgl` or `fallback` to select the other renderers. Set LITE=1 to exercise the reduced detail tier. The simplified board has no inspection camera.

`python tools/atlas_check.py webgl` reuses one renderer for twelve changes between theater and battlefield. It loads saved campaign checkpoints and commands an actual march at every stop. This isolates the presentation service from the full browser shell. To reuse a previously generated file from fixtures.mjs set FIXTURES to its path. Set THEATERS to a comma-separated list to focus on particular chapters. Set CAPTURE to an existing folder and CHROMIUM to your browser executable. Run graphics tests separately on memory-limited hosts.

For the complete terrain check, run `node tools/ground_check.mjs`. This generates all 120 contested battlefields from the Nexus scenery factory, samples the 61 playable centers on each and checks four footprint corners per settlement against the actual heightfield. It reports the largest height difference in world units and fails if any corner differs by 0.025 or more. The regular suite keeps a smaller twelve-field sample for speed.

## Shadow continuity

Run `python tools/shadow_check.py webgl` or `python tools/shadow_check.py webgpu` in a Playwright environment. Set CHROMIUM to a local executable when needed. Set CAPTURE to an existing directory to save the key frames. The check drives the real Sabine Road renderer through four simulated 450 ms frame intervals, switches the detail preference off and back on, and marches into Tibur. It verifies actual shadow map state and counts distant tree instances that cast shadows. The controlled clock exercises the adaptive transition. Use normal gameplay on hardware for frame rate measurements.

## Surveyed campaign and frontier

Run these from the root with Node, Python Playwright and an installed Chromium. Use CHROMIUM to select an executable. On software graphics, finish each browser process before starting the next.

```sh
node tools/ground_check.mjs
node tools/frontier-check.mjs
python tools/road_check.py
python tools/world_check.py
python tools/world_check.py fallback
node tools/fixtures.mjs > /tmp/rome-campaign.json
FIXTURES=/tmp/rome-campaign.json python tools/road_check.py fallback
```

The road check opens the survey and marches into Tibur. With FIXTURES set it also loads the earned victory, opens credits and checks that a frontier inherits the veterans while preserving the story slot. BASE_URL selects an already hosted copy. The world check starts from the title, negotiates a treaty, crosses east, reloads the exact saved encounter, takes an order and withdraws. WORLD_WIDTH sets the WebGL viewport width. CAPTURE can point to a directory for frontier screenshots.

The historical `traverse.mjs frontier` argument selects the shorter **authored** story route. Use `frontier-check.mjs` for generated wars. It checks neighboring surfaces, signatures, occupancy, activity after long absences and 100 consecutive wars. On a failed chapter, the campaign replay changes the approach and stance on retry without changing difficulty or granting resources.

## Mounted terrain

Use Chromium with Playwright. Set CHROMIUM if it lives outside Playwright’s normal installation. Run each browser check separately on a software renderer.

```sh
node --test cavalry-of-rome/tests/ride.test.mjs
python tools/ride_check.py
python tools/ride_check.py seam phone
python tools/ride_check.py frontier
python tools/atlas_check.py ride
```

The first browser journey starts a fresh story, moves in Tibur, leaves, resumes, engages and withdraws through the report. The next two restore positions just short of a border and cross it using movement input. The frontier fixture earns its treaty through the command service. The atlas check opens earned map checkpoints on the same renderer. Set FIXTURES to an existing fixtures.mjs export to reuse the checkpoints. Add webgpu to the atlas command to request that provider. CAPTURE points to an existing screenshot directory.
