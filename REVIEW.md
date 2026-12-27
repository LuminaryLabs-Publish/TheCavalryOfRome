# Campaign review and acceptance

This is a playable browser release candidate. The actual entry switched at a47ed7f after 102 tests passed. Chromium reached the 3D map, battlefield, retreat and return on the software WebGL2 backend. At 1400×850 the initial map submitted 36 draws and 384,607 triangles. Combat submitted 105 draws and 273,213 triangles. The phone check used a 390×844 CSS viewport.

## Upgrade plan

| Review | Gap to address | Change and exit evidence |
| --- | --- | --- |
| 1 · Consequences | Repeated victory conditions and passive rival on strategic roads | Make enemy movement and secondary orders legible and consequential. Retest all roads, defeats and the full campaign. |
| 2 · Art and cost | Conical ridges, settlements too similar, static shadows redrawn, crowded site labels | Distinguish site silhouettes, protect centers, vary relief, reuse shadows and simplify static draws. Inspect map, battle and phone screens again. |
| 3 · Battle readability | Instant AI transitions, hard to trace damage or unit types | Surface movement, attack, casualty and AI feedback, make the selected and targeted units distinguishable and verify a real victory. |
| 4 · Continuity | Incomplete checks for damaged saves, focus after rebuild and inaccessible offscreen orders | Exercise reload, bad data, storage denial, keyboard, mobile, recovery and graphics fallback. |
| 5 · Release | Old descriptions and incomplete evidence for every domain and provider | Inventory the pinned domain catalog. Test real source on the Pages subpath, rerun all suites, compare Git objects and verify deployment. |

The final verification matrix covers the eleven requested steps, including remaining release qualifications.

### 1. Strategic consequences

The reserve preview matches real deployment and expires after a day. Six secondary orders affect denarii and renown. The legal campaign traversal now completes 72 engagements in 530 rounds. No battle results were injected. A new regression exercises a forecast, march and withdrawal.

### 2. A more readable theater

Distinct granaries, markets, foundries and watchtowers now join the fort, temple and capital. The terrain flattens locally under settlements. Updated mobile offsets separate the first road's labels. Checked 3D strategic and tactical screens on Chromium with software WebGL2 and WebGPU. The revised WebGPU frame counters showed 273,155 strategic triangles and 122,557 tactical triangles. Shadow maps are invalidated on scene or unit changes. These are geometry counts, not hardware frame rate claims.

### 3. Tactical command and feedback

Added unit type letters, short movement animations, damage and counterattack messages, particles for lost formations and a running order history. Tested Chromium WebGPU at 1152×740. Recruited cavalry, chose Wedge, marched, moved manually, reloaded and matched the whole saved encounter, ended with E, received the AI response, delegated 16 individual legal orders and won Tibur in four rounds without losing a formation. The report gave 29 denarii including the secondary order. Confirmed map ownership, opened the journal, then restarted on Veteran.

### 4. Recovery and access

The first keyboard traversal skipped an adjacent province. Arrow navigation now favors linked roads and restores focus through redraws. Added a last-day warning, persistent storage alert, save validation for reports, positions, combatants, doctrine hands and events, and a no-GPU path. Node tests exercise corrupt saves, loss and retry. The browser regression runs the served source at the real Pages URL prefix. Software WebGL2 completed the tactical loop and recovered an intentionally corrupted latest save from the previous command. With storage and both GPU APIs unavailable the simplified board still permitted recruitment, movement, retreat, journal and restart. A stale round notification was cleared on phase changes.

### 5. Release and long campaigns

A short route alone did not establish a playable war. Larger traversals exposed severe late attrition. The first Veteran run exhausted the column in Asia Minor. A full-conquest retry ran out of time in Latium. Formations now retain experience, gain reserve strength after three and eight victories and recover a point after veteran wins. An initial version inadvertently reduced attack power after promotion at equal health. The combat calculation now caps effective fighting strength at the original six and has its own regression test. Retrying late chapters provides replacement funds. Controls, starting troops and deadlines remain different on Veteran.

| Traversal | Capitals | Recorded captures | Recorded rounds | Chapter retries |
| --- | ---: | ---: | ---: | ---: |
| Frontier | 12 | 72 | 473 | 0 |
| Full conquest | 12 | 120 | 754 | 0 |
| Veteran | 12 | 72 | 627 | 8 |

All traversals use public commands and real combat. The timeline retains only the successful attempt after retrying a chapter. Veteran remains demanding and needs independent player testing. A separate fixed-reward regression follows another 72-encounter path. See [domain coverage](DOMAINS.md) for the precise limits of native integration, [tools](tools/README.md) for replay commands and [the production plan](plan.md) for the release gates.

### Follow-up on art and runtime

The first version of the map showed stepped faces on the mountains. It also built the model batches directly from the part recipes. The revised factories produce registered Nexus object descriptors for 23 model definitions. The renderer consumes the validated transforms and material references. Native Nexus functions supply relief geometry, instance data, weather-specific light descriptions and material descriptors. The Three.js adapter supplies the GPU backend, smooth normals, relief shading, repeatable normal and roughness textures, and animated water.

Reviewed the map and battle on software WebGPU and WebGL2 at 1152×740 and the map at 390×844. The opening map reported 42 draw calls and 273,155 triangles. The second round at Tibur reported 110 calls and 127,465 triangles. The six extra calls on each screen separate metal and painted surfaces. The simplified board passed with both graphics APIs and local storage unavailable. None of these counters establishes frame rates on player hardware.

## Three checks of the release

The build under review is [44c2c33](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/commit/44c2c336dcf50b70f6da260dc67b7a84654d4920). Each pass rechecked source identity, ran the full suite and replayed all three routes. The columns highlight different evidence from those checks. Browser checks used the served source separately. These were automated reviews and direct inspection by the implementer.

| Requested step | Pass 1 · scope and sources | Pass 2 · execution | Pass 3 · delivery and limits |
| --- | --- | --- | --- |
| 1. Bootstrap | Shared framework and tracker | Checked guide references | Rechecked Guide 200 and active spine |
| 2. Kits | Pinned Labs and engine checkouts | Matched all 2,505 kit file blobs | Same Git bytes. Eight stale catalog hashes in the inference kit. No private files published |
| 3. Engine | Pinned 0.0.7 branch, upstream reports 0.0.5 | Executed native runtime, registry and typed Sequence factories | Both dependency bundles rebuilt byte-for-byte |
| 4. Original direction | Read the strategy and encounter designs at 5d50d345 | Replayed the original 96 tests alongside 14 new ones | Original entry retained at legacy.html |
| 5. Campaign | Twelve theaters and 120 contested sites | All 360 Veteran site and stance deployments connected | All three routes reached the ending with the same results each time |
| 6. Domain inventory | Compared the catalog with DOMAINS.md | Exercised model, terrain, material, light and particle outputs | All 28 domains documented. Native use remains partial |
| 7. Plan | Verified production plan, recovery and release gates | Followed ordered dependencies and retested changes | Active spine and review linked from README |
| 8. Implementation | Restricted writes to the game repository | Compared sandbox files to remote Git blobs | All 36 changed paths on main matched. Both workflow files and the archive were unchanged |
| 9. Art and quality | Reviewed strategic, tactical and small-screen views | Checked object bounds, IDs, normal maps, terrain and recovery | Stylized miniatures. Hero art, independent playtests and physical device budgets remain open |
| 10. Upgrades | Reviewed the five gap and change records above | Rechecked earlier failures and late attrition | 110 passed, 0 failed and 0 skipped on each of three runs |
| 11. Delivery | Checked Pages path and bundled files | GitHub tested and published the static game | Verified the public map and march selection. No multiplayer server deployed |

The full conquest run submitted 5,290 legal commands. Frontier submitted 3,311 and Veteran submitted 7,411 including discarded attempts. The three runs of each route produced byte-identical result summaries. See [the GitHub test and deployment job](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/runs/52174790767) and [the public game](https://luminarylabs-publish.github.io/TheCavalryOfRome/).

### Remaining production work

1. Establish frame-time and memory budgets on physical phones, integrated graphics and desktop GPUs. Profile long sessions and use the data to set quality tiers.
2. Give the cavalry, infantry and garrisons individual high-detail models, animated rigs, close-view materials and LOD transitions. Review each family at gameplay and inspection distances.
3. Diversify the road layouts and chapter objectives. Test recruitment, route comprehension and late attrition with independent players on both difficulties.
4. Complete the native service work recorded in [the domain inventory](DOMAINS.md). Validate the separate match server with two remote clients before presenting online matches as a hosted feature.
