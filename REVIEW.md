# Campaign review and acceptance

The first integrated build is a candidate. The actual entry switched at a47ed7f after 102 tests passed. Chromium reached the 3D map, battlefield, retreat and return on the software WebGL2 backend. At 1400×850 the initial map submitted 36 draws and 384,607 triangles. Combat submitted 105 draws and 273,213 triangles. The phone check used a 390×844 CSS viewport.

## Upgrade plan

| Review | Gap to address | Change and exit evidence |
| --- | --- | --- |
| 1 · Consequences | Repeated victory conditions and passive rival on strategic roads | Make enemy movement and secondary orders legible and consequential. Retest all roads, defeats and the full campaign. |
| 2 · Art and cost | Conical ridges, settlements too similar, static shadows redrawn, crowded site labels | Distinguish site silhouettes, protect centers, vary relief, reuse shadows and simplify static draws. Inspect map, battle and phone screens again. |
| 3 · Battle readability | Instant AI transitions, hard to trace damage or unit types | Surface movement, attack, casualty and AI feedback, make the selected and targeted units distinguishable and verify a real victory. |
| 4 · Continuity | Incomplete checks for damaged saves, focus after rebuild and inaccessible offscreen orders | Exercise reload, bad data, storage denial, keyboard, mobile, recovery and graphics fallback. |
| 5 · Release | Old descriptions and incomplete evidence for every domain and provider | Inventory the pinned domain catalog. Test real source on the Pages subpath, rerun all suites, compare Git objects and verify deployment. |

After these, recheck all eleven requested steps against the source tree, the running build and remote delivery. Keep any outstanding release qualifications visible.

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
