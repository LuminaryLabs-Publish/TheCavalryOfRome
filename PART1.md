# The valley campaign

[Play](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Old entry](review/valley/before.jpg) · [Original survey](review/valley/original.jpg) · [New entry](review/valley/overlook.jpg)

## Start at Tibur

Open **New campaign → Standard**. Drag to travel, right-drag to orbit, scroll to zoom and use the compass to reset the view. On touch screens drag, pinch or use the turn buttons. **Atlas** (C) locates a province on the familiar chart. Pick a flag there or directly on the land. **Ride** (R) resumes your scout. A flag’s **Ride from** command starts a fresh approach.

Scout using WASD or the touch stick, hold Shift to gallop, and open the riding atlas to set a bearing. Only an open province in the active theater allows engagement. Use **Camp** for recruitment, provincial orders and recovery. Choose a stance, then **March** or **Engage**. Tap the march or press Space to skip the flight. Fast orders and reduced motion go straight to deployment.

| Campaign moment | Runtime capture |
| --- | --- |
| Follow the bearing to Tibur | [Mounted scout](review/valley/riding.jpg) |
| Follow the column | [March](review/valley/march.jpg) |
| Select units, destinations, attacks or doctrine cards | [Deployment](review/valley/battle.jpg) |
| Acknowledge victory and inspect the Roman standard | [Capture](review/valley/captured.jpg) |
| Continue the saved campaign | [Restored ownership](review/valley/restored.jpg) |

## Why the landscape changed

The previous entry built an orthographic board from the chapter chart. The riding scene also separated chapters into frames and generated its own ground tiles. The original world builder still ran in the legacy entry. Increasing the board dimensions would have preserved both separate surfaces.

The campaign now calls the original landscape builder, water safety, prop clearance, temple carving, recoloring, cobbles and bridge correction in order. The input survey has 271,441 vertices and 540,800 triangles across 18,000 × 18,000 metres. It includes seven rivers, six lakes, seven corrected bridges, ten regional footprints, nineteen authored paths and 34 temple carves. The TSL ports run on the bundled Three.js WebGPU and WebGL2 backends.

The original mesh is the **input** to a playable refinement. One survey step is 58 metres. The `valley.nexus` sequence places twelve bases and 120 fields together in a fixed order. Tibur stays at the original East Ridge. Other battlefields use 46% scale. Of 132 anchors, 61 move to make room for water, structures or another site. Each site retains its campaign ID and tactical rules. Terrain under the grid blends into the original relief. The simulation, approach, formations and camera use the same forward and inverse site transforms.

The renderer culls 169 terrain chunks and uses coarser indices at a distance. Near the player the surface sampler reads the rendered triangles. Instanced structures and formations follow that surface. A five-by-five riding window streams near detail. The active chapter draws its supply links, crossings and settlement activity. Other theaters are available for scouting. Story and Frontier retain separate saves. Frontier keeps its procedural sectors and treaty crossings in the same camera and interaction system.

## Persistence and recovery

The campaign API still resolves all orders and owns time, stores, casualties, control, veterans, commander choices, siege terms, trade and diplomacy. The march is saved before its animation. A win holds the camera on the captured site while the next objective becomes available. Withdrawal from a mounted engagement returns to the scout. Old story riding saves migrate relative to their nearest former settlement, retaining the earlier pose under `rome.ride.1.v2` when storage is available. A browser without 3D support keeps the simplified command view.

## Sandbox results

All 188 tests passed. The original and restored landscape buffers matched byte for byte before site placement. The refined world passed 7,320 cell checks with zero site overlaps and all 129 tactical bridge cells accessible. Chromium rendered an overlook, a ride and a battle in each of the twelve chapters. A new campaign recruited cavalry, entered Tibur on horseback, won with Delegate and restored Roman control after reloading. A separate withdrawal returned to the saved riding position.

The campaign simulation won 120 battles and took twelve capitals in 775 rounds with one chapter retry. The Frontier checks included 10,000 seeds, 100 simulated campaigns and 1,000 crossings.

## Reproduce the checks

Run `npm test` in `cavalry-of-rome`. The other commands run at repository root. Browser checks use Python Playwright with Chromium. Set `CHROMIUM` to the browser executable if needed. Use a fresh browser profile for each run. Set `CAPTURE` to a directory for frame evidence.

| Command | Scope |
| --- | --- |
| `python tools/survey_check.py` | Compares position, normal, color and index buffers against Git revision `7db5c16f` in a local browser. Requires the full Git history and Three.js 0.185.0 under `node_modules`, or `THREE_BUILD` set to its build directory. Checks overlap, all 7,320 cell centers and bridge access on the refined world. |
| `node tools/ground_check.mjs` | Original tactical and settlement clearance checks |
| `node tools/traverse.mjs conquest` | All 120 encounters through the campaign API |
| `node tools/frontier-check.mjs` | Generated wars, sector continuity and outcomes |
| `python tools/atlas_check.py` and `python tools/atlas_check.py ride` | All twelve chapters across overlook, deployment and mounted entry |
| `python tools/valley_check.py campaign` | Recruit, set Wedge, ride, engage, win with Delegate, capture and reload through the actual UI |
| `python tools/valley_check.py resume` | Load the last Tibur order, win, acknowledge, then reload the actual save |
| `python tools/valley_check.py play phone` | Touch viewport, atlas, ride and battle resume |
| `python tools/valley_check.py march motion` | Follow the army in motion |
| `python tools/valley_check.py check gpu` | WebGPU overlook |
| `python tools/ride_check.py` and `python tools/ride_check.py frontier` | Withdrawal and mounted treaty crossing |
| `python tools/world_check.py` and `python tools/world_check.py fallback` | Frontier diplomacy, crossing, resumption and retreat with and without 3D |

The browser checks use software graphics. They establish functionality and visible output. Physical GPU performance, long sessions and the full set of procedural Frontier combinations remain unmeasured. Campaign completion is automated. The browser checks exercise representative battles in each chapter.
