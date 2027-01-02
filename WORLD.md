# The road from Tibur

[The current valley campaign](PART1.md) places all twelve theaters in one landscape. The sections below document earlier releases, including the former coordinate system.

## Previous mounted release (1592b11a)

[Play the browser build](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Earlier player source](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/commit/1592b11a8ca46955dc08b202bb11b83c2daa1f6d) · [Pages deployment](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/runs/52244532994) · [Production spine](.agent/cavalry-of-rome-spine-v1.0.0.jsonl)

## Mounted reconnaissance

Choose **Ride** at Tibur and steer down the East Ridge approach. A route marker measures distance in meters. Open **Atlas** to select a local flag or one of the twelve theater bases. The marker turns the camera toward that place. Getting there is up to you. You can cross a boundary, explore and turn around without spending a day. Use the flag menu’s explicit deployment choice if you want a different starting point.

The original surveys shared some coordinates. In this release the riding atlas moved each theater into a separate frame and blended the hills between them. The 120 battlefields keep their own survey transforms. Every ground tile has 48 subdivisions per side, a one-sample border for surface normals and a shared global lattice. The horse follows the rendered triangles. The renderer keeps a five-by-five window and recycles terrain outside it. The 3D view uses the existing sculpted rider and scenery. The simplified board remains playable without roaming.

The campaign and its expedition keep separate orders and separate local riding positions. Crossing a frontier on horseback only scouts it. After a treaty, defeat or victory, confirm one of the four border roads to transfer the army. The riding origin changes by an exact sector width or depth. Camera, travel, surface and grove locations remain aligned. **Engage** switches to the tactical board, and the report returns to the saddle when the war continues.

[Tibur in WebGPU](review/riding/tibur.jpg) · [Italia approach](review/riding/north.jpg) · [Across the line in Sicilia](review/riding/beyond.jpg) · [Mounted atlas](review/riding/compass.jpg)

### Riding checks

The [check results](review/riding/validation.json) record the actual checkpoints. A clean archive passed 186 tests. Chromium rendered all 12 regions through WebGL2 on one renderer with five resident textures at each stop. Tibur also rendered through WebGPU. The phone-width test rode from Italia into Sicilia, loaded five fresh tiles and kept 25 in memory. The seeded frontier test rode across the east line, then confirmed the transfer after a treaty. Both journeys restored a position just short of the boundary. All four directions passed separate terrain and grove comparisons.

The checks cover software rendering. Frame rates on physical devices, long play sessions and every possible generated crossing remain unverified. The shipped page matched the local player byte for byte on all twelve changed web assets and both bundled libraries.

## First battle

Select **New campaign**. Open Tibur’s flag before marching. The gold road climbs beside a higher left flank. The middle is lower, so check the sight line before committing skirmishers. A cavalry charge needs room to run and a target ahead. Open the selected formation to inspect support and fatigue. You can skip the automatic march animation with Space or a tap. At camp, look at the town’s grain and damaged roads before deciding where to send a patrol.

![Tibur after the first move, captured in Chromium](review/world/tibur.jpg)

## What changed

| Goal | Player experience | Implementation boundary |
| --- | --- | --- |
| 1. Terrain | Read hills, woods, rocks and crossings on a flag before entering the fight. | Tibur uses the original East Ridge at station 110, reversed toward the crest. The original world function supplies 120 survey frames. Elevation is compressed for the miniatures, with support under individual bases. Only Tibur has the traced ridge road. Other roads and water obstacles use authored theater layouts. |
| 2. Warfare | Follow the escort down a controlled road. Skip or reload after commitment and recover the same encounter. | The campaign commits one order and saves it before the animated approach. It keeps the same renderer and switches from the regional view to a 61-cell encounter. The camera changes scale at contact. This remains a turn-based command game. |
| 3. Towns | Watch grain carts travel. Patrol or repair roads, purchase supplies, send relief and negotiate passage. | Households, labor, trust, unrest, production, cargo, damage, raids and agreements update on strategic days. Cargo stays with the cart until it arrives, diverts, returns or is lost. A blockade advances two dawns. |
| 4. Command | Choose Line, Wedge or Screen. Use spotters, flanks and rallying. At a capital consider a breach, blockade or parley. | Movement cost, line of sight, fatigue, support, run-up and retaliation use shared tactical rules. Siege terms take effect on the march. Opponents and delegated actions use legal orders. |
| 5. Consequences | Recognize surviving standards in camp and see lost officers after a battle. Towns retain battle scars and broken agreements. | Recent battle history holds 32 entries. Provincial history summarizes previous chapters. New expeditions can inherit four experienced formations, keeping their standards as local slots change. A retired expedition is distinct from the original victory. |
| 6. Presentation | Follow terrain contours, three cart loads, patrols, flags, shadows and the animated march. Use the field manual and inspect formations. | Reuses the existing sculpted library, outlined instances, stepped materials, weather, particle effects, sound mix and credits. The browser uses the supplied WebGPU or WebGL2 graphics adapter, plus a simplified board. This update does not replace the art and sound catalog. |
| 7. Frontier | Start independently or carry veterans beyond victory. Use public works and diplomacy, take a capital or face defeat. Cross a border after settling the war, revisit contested towns, export a save or retire. | The generator uses 12 regional families. A 7 × 7 atlas keeps nine detailed sectors and 40 summaries. A single theater is active. Shared edge data align adjacent sectors. Untouched territory costs no save space. Records for visited sectors grow with exploration. |

[Scout report on a phone-sized viewport](review/world/tibur-scout.jpg) · [Live WebGL2 entry](review/world/tibur-entry.jpg) · [Frontier map](review/world/front-start.jpg) · [Treaty and travel costs](review/world/front-treaty.jpg)

The story keeps Italia, Sicilia, Hispania, Alpes, Gallia, Germania, Dacia, Thracia, Asia Minor, Syria, Africa and Latium in order. Each has a base and ten contested sites. The original Rome ending stays available. A direct expedition starts from **Endless frontier**. The story lives in `rome.1` and the expedition in `rome.frontier.1`, with separate backups. A legacy battle can finish on the prior rules. The next march receives a fresh survey. Keep an exported expedition if browser storage is scarce.

## How to change the game safely

Nexus 0.0.7 supplies the engine, Sequence execution, domain services, object registry, spatial math and particle sampling. The campaign service owns the write. Definitions live in [imperium](cavalry-of-rome/imperium). Campaign, terrain, military, settlement and frontier rules are project operations.

| Sequence documents | Responsibility |
| --- | --- |
| `theater.nexus`, `landscape.nexus`, `routes.nexus` | Resolve the regional plan and site, read heights and reject a disconnected battlefield. |
| `roam.nexus`, `range.nexus` | Place the surveys, join their roads and stream terrain, water, obstacles and groves as the scout moves. |
| `field.nexus`, `maneuver.nexus`, `siege.nexus` | Deploy the formations, forecast legal orders, price and resolve a siege. |
| `settlement.nexus`, `aftermath.nexus`, `frontier.nexus` | Settle daily accounts, commit losses once and seed the next war. |
| `atelier.nexus`, `scenery.nexus`, `effects.nexus` | Supply model families, placement, relief, light and impact samples to the presentation service. |

## Review results

| Review | Finding, correction and evidence |
| --- | --- |
| 1. First orders | The old flat field hid the crest until contact. The flag now draws the same 61-cell survey used at deployment. Scouting leaves state unchanged. A screenshot caught a global icon style that compressed the map to 21 pixels. The corrected report passed visual and geometry checks at 390 and 756 pixels wide. The first WebGL2 check ran at Tibur before expansion. |
| 2. Balance | A fixed Veteran replay repeated a loss at Latium. The replay can now vary stance and approach on retry. The defeat screen tells players about these choices. No difficulty or resource exception is used. All three campaign routes and both sets of standing orders reached the ending in automated runs. |
| 3. Motion and lighting | The 24-view WebGL2 check switched between each theater and one encounter on a single renderer. A controlled slowdown retained the 2048 shadow map, including 696 distant casters on the adaptive tier. The detail switch disabled and restored shadows. |
| 4. Recovery | A software WebGL2 session crashed under concurrent load. One further reload timed out. An isolated 650 × 650 run completed a treaty, crossing, in-battle reload, withdrawal and return. The fallback also passed with storage disabled. This leaves a long-session reliability risk. |
| 5. Complete journey | The clean WebGPU run moved, reloaded and won Tibur. Automated commands completed the authored campaign. A browser test used a victory earned by those commands to open credits and fork the frontier. Further tests covered settlements, crossing and retirement. These linked checks leave a continuous human playthrough open. |

| Final campaign replay | Captures | Capitals | Rounds | Chapter retries |
| --- | ---: | ---: | ---: | ---: |
| Full conquest | 120 | 12 | 775 | 1 |
| Short standard route | 72 | 12 | 508 | 0 |
| Short Veteran route | 72 | 12 | 608 | 1 |

The ground check sampled 7,320 playable centers and 1,920 settlement corners. The largest measured corner gap was below 0.000001 world units. The frontier check used 10,000 seeds with 2,475 distinct measured signatures and 1,000 neighbor comparisons. In a separate 100-war simulation, 12,885 orders produced 297 battles, 53 capital victories, 40 treaties and seven defeats. Its revisited circuit reached 16,721 bytes at the measured settlement checkpoints. A 10,000-turn absence produced the same civil ledger as advancing one turn at a time.

## Earlier campaign audits

1. **Scope.** Trace the seven goals above to the active game and [domain map](DOMAINS.md). The mounted update covers free movement. Fully shared landmark geometry, independent private-kit reproduction and physical-device art approval remain open.
2. **Reconstruction.** A clean export passed 181 tests with zero skips. Rebuilding the pinned engine reproduced the shipped runtime byte for byte. The existing graphics provider was reused. See [reproduction commands](tools/README.md) and [machine-readable results](review/world/qualification.json) and [audit findings](review/world/audits.md).
3. **Published entry.** The existing Pages job succeeded. A byte comparison matched 138 web files plus three mesh packs and one font. After fixing the survey, both changed files were checked again. The live WebGL2 route reached Tibur. The repeated live Chromium run on the simplified board opened the flag, marched into Tibur, continued an earned victory, opened credits and copied veterans without changing the story save. No workflow changed.

Physical desktop and phone performance, extended user play, audio listening, a complete terrain seam and hoof-contact survey, and very large unique-sector saves still need review. The software renderer cannot establish the target frame rates or final AAA readiness.
