# Surveyed world and endless wars

See the [current review](WORLD.md) for the Tibur baseline, campaign and frontier checks, published package and remaining qualification. Earlier results below apply to the revisions they describe.

# Shadow continuity

[Play](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Lighting fix](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/commit/1a53064d76f17d915ecebf2ac8849f9c68c29d75) · [Pages deployment](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/runs/52194177825) · [Reproduce](tools/README.md#shadow-continuity)

After four simulated 450 ms frame intervals, the old renderer disabled the entire shadow map. It also stopped trees casting shadows when they switched to the distant meshes. Shadows now follow the player’s **High detail and shadows** setting. During a slowdown the game reuses its 2,048 × 2,048 shadow map between idle updates, refreshing it every 340 ms instead of 170 ms. Combat updates it on every action frame and once more when the unit comes to rest.

Chromium with SwiftShader passed on WebGL2 and WebGPU. The Sabine Road kept 357 of 357 distant trees casting at reduced quality. The [march into Tibur](review/shadows/encounter.png) kept 274 of 274. All 149 automated tests passed three times. These controlled frame intervals test the switch between quality levels. Physical device frame rates remain unmeasured.

| Under load | Player disables shadows | Player restores shadows |
| --- | --- | --- |
| ![Shadows remain under load](review/shadows/slow4.png) | ![Manual setting off](review/shadows/disabled.png) | ![Manual setting on again](review/shadows/restored.png) |

# Commanding the road to Tibur

[Play the campaign](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Game revision](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/commit/fdc6d8d1d6c017a93a5021ca8ba7028ce4125ed2) · [GitHub Pages deployment](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/runs/52190671250) · [Check results](review/command/checks.json) · [Reproduce the tests](tools/README.md)

![The grain route from Roma to Tibur in Chromium](review/command/webgpu-orders.jpg)

Before marching, open the [War council](review/command/webgpu-council.jpg). Guard the carts and keep a legion alive to recover supply after winning. Race ahead and march in Wedge to start with an extra Command. You can change your decision until you march. Each of the twelve theaters has its own pair of orders. You can also leave the choice open and play the original route.

## Five reviews

| Pass | What changed | What we checked |
| --- | --- | --- |
| 1. Tibur | Put the approach road, fields and hexes into the ground material. The settlement now carries its identity from the map into battle. Moved the granary clear of a slope that cut through a corner. | The [full terrain check](tools/ground_check.mjs) passed on 7,320 hex centers and 1,920 building corners across all 120 sites. [Tibur charge preview](review/command/webgpu-advance.jpg). |
| 2. Twelve theaters | The scenery factory lays out landmarks, cover, river channels, reeds and groves. Wind moves the plants. The coast uses explicit color channels after an earlier WebGPU frame showed black foam. | Checked 120 site layouts against the tactical boards and tested crossings and vegetation on the Rhine. These are layout tests. The browser sweep samples one march per theater. |
| 3. Command and motion | A focused destination shows its legal route and cost. Press I or use the crosshair to switch between the overview and the selected formation. Riders, hands, reins, weapons and hooves move together. | Sampled 200 poses for each of the 24 formations. The [inspection view](review/command/webgpu-inspection.jpg) reached 3.28× and returned without spending an order or changing the saved battle. |
| 4. Decisions | Each standing order changes deployment, reinforcements or the result of a victory. The journal keeps the choice. A chapter retry releases it for that chapter. | Checked cancellation, saving, invalid history, resource limits, rewards and a locked journal. In the browser, Race ahead survived a reload and opened the Wedge battle at 5 Command. |
| 5. Scene changes | A larger army at Tyndaris exposed stale plinth colors. Roman and opposing units now use separate instanced bases. Halos and particles use dynamic colors. The illustrated board keeps its line widths on a narrow screen. | Compared the number of bases for each side with its actual deployment. Checked the [phone layout](review/command/fallback-advance.jpg) at 390 × 844 without 3D. |

![A plotted charge before issuing the order](review/command/webgpu-advance.jpg)

## Campaign verification

The final suite passed **147 of 147** tests three times with no skips. Replaying each route without a standing order three times produced byte-identical result summaries to the Blender revision. These runs used the same campaign API and legal commands as the player. The automated player delegates combat. Across six additional runs with standing orders, it completed 528 battles without retrying a chapter. Repeating all six in reverse test order produced the same summaries. This checks that those routes are winnable. Human difficulty remains unmeasured. Rounds and victories count the retained campaign record. Retries can discard an earlier attempt.

| Route | Council selection | Victories | Rounds | Retries | Capitals |
| --- | --- | ---: | ---: | ---: | ---: |
| Conquest | No order | 120/120 | 731 | 0 | 12 |
| Conquest | First in all 12 | 120/120 | 708 | 0 | 12 |
| Conquest | Second in all 12 | 120/120 | 694 | 0 | 12 |
| Frontier | No order | 72/72 | 455 | 0 | 12 |
| Frontier | First in all 12 | 72/72 | 439 | 0 | 12 |
| Frontier | Second in all 12 | 72/72 | 468 | 0 | 12 |
| Veteran | No order | 72/72 | 536 | 1 | 12 |
| Veteran | First in all 12 | 72/72 | 563 | 0 | 12 |
| Veteran | Second in all 12 | 72/72 | 521 | 0 | 12 |

## Rendering and limits

These are browser checks against the served sandbox source in Chromium 143 using SwiftShader and reduced motion. The WebGPU campaign control test used the game shell at reduced detail. The WebGL2 test ran the scenery service at 680 × 398, loaded real campaign checkpoints and issued a march at each of twelve stops. Checks included the chosen destination, bridge count, team sizes and loaded models. The scene counters reported seven textures on the strategic maps and six on the battlefields.

| [Tibur · four Roman formations](review/command/atlas-01-battle.jpg) | [Tyndaris · eight Roman formations](review/command/atlas-02-battle.jpg) |
| --- | --- |
| ![Four red and two blue bases at Tibur](review/command/atlas-01-battle.jpg) | ![Eight red and two blue bases at Tyndaris](review/command/atlas-02-battle.jpg) |

![All three crossings at Novaesium with seven Roman and three opposing formations](review/command/atlas-06-battle.jpg)

Long WebGL2 runs crashed, including one without screenshots. The individual map and battle results in [the check record](review/command/checks.json) come from separate runs. In later runs we capped the renderer JavaScript heap at 320 MB and used CPU-backed 2D canvases. No root cause is established. The [phone view](review/command/fallback-advance.jpg) used a simulated viewport.

The first high-detail WebGPU attempts crashed. In a separate run without screenshot capture, both zoom cycles returned to the regular mesh tier. The Sabine Road went from 652,391 submitted triangles to 1,474,481. Tibur went from 506,764 to 1,073,908. The renderer reported 83 available Blender models at each stop. In a fresh browser, an intentionally incomplete model download triggered the backup geometry. These measurements describe submitted geometry and image resolution. They cannot predict hardware frame rates.

The Pages job tested and deployed the static game. There was no change to GitHub workflows. The separate multiplayer host and the Nimble Fox package are outside this deployment. Frame rates, sustained memory use on physical hardware and independent player impressions still need measurement. See [engine coverage](DOMAINS.md) for the remaining native provider work.

---

# Blender miniatures and the Sabine hills

[Play](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Native gallery](art/Miniatures.blend) · [Modeling guide](art/README.md) · [Blender evidence](review/sculpt/blender.json) · [Browser and campaign checks](review/sculpt/checks.json)

![The guard above the mist in Chromium](review/sculpt/lookout.jpg)

The earlier Blender revision was [a24dedf3](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/commit/a24dedf37e59a784ad6fdf68074008ba844e0c06). The [Pages job](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/runs/52184404324) passed 132 tests and deployed the game. The opening view, two map views and two combat views below come from the sandbox browser. Blender renders show the source geometry under studio lighting.

## Five reviews

| Review | Finding and change | Check |
| --- | --- | --- |
| 1. Wing lancer | The original barrel was three intersecting forms. Replace it with a single cross-section mesh, taper the legs and model the muzzle, mane, bridle, saddle edges and crest. | [Three-quarter](review/sculpt/lancer.jpg) and [side](review/sculpt/side.jpg) renders. Re-importing the [GLB](art/WingLancer.glb) restored 11 groups and 25,868 triangles. |
| 2. Whole gallery | Build distinct branching trees, stepped crowns, fluted stonework, folded cloth and equipment while retaining the scale and anchors of Tibur. | [All 83](review/sculpt/gallery.jpg) in 279 native meshes. The compressed source reopened and re-exported a byte-identical close-up mesh archive. |
| 3. World | The old distant slopes broke into sharp peaks. Smooth the horizon outside alpine terrain, extend the foreground grove and layer the mist by wind and climate. Increase strategic sampling from 160 to 200 cells per side and tactical sampling from 72 to 112. | In the isolated mist test before replacing the models, 4,403 of 5,684 near-valley pixels changed by at least five levels over 4.8 seconds. The sampled rider and title stayed fixed. All 12 tactical configurations kept the banks outside playable hexes. |
| 4. Detail and ink | Keep the eight-band light ramp and layered grain. At high detail, request at least 1.25× rasterization up to the resolution cap. Preserve thin contours on far trees. Reuse ink positions, indices and widths, retain separate welded normals and free the cinematic group during play. | The opening and two strategy frames matched byte for byte across the buffer change. Reported geometries dropped from 148 to 121 on the map and 111 to 84 during the encounter. Posing the rider twice at the same time reproduced its coordinates. |
| 5. Recovery and release | Concurrent software-rendered sessions crashed. The new zoom sequence passed both camera transitions and produced all five captures. A second page in the same browser then crashed at startup during the interrupted-download test. Use a fresh process for that test. | The isolated interrupted download fell back to the original meshes. With 3D disabled, title, campaign, battle and phone checks passed on the simplified board. Root cause of the crashes remains unconfirmed. |

![Nine Blender tree variants](review/sculpt/trees.png)

## Browser and campaign checks

| View | Overview | Close view |
| --- | --- | --- |
| Sabine Road | [644,191 submitted triangles](review/sculpt/sabine.jpg) | [1,466,281](review/sculpt/sabine-close.jpg) |
| Tibur | [506,459 submitted triangles](review/sculpt/tibur.jpg) | [1,091,093](review/sculpt/tibur-close.jpg) |

The checks cover 12 strategic maps and 12 first engagements in WebGPU. The first eight theaters ran before the final buffer change and the last four after it. Each fit view showed 11 province buttons with no clipping or pairwise overlap. WebGL2 covered the Tibur charge, 20 decoded sound files, a peak of 40 particles during the exchange, capture and reload, the last strike at Rome, the 12 victory banners, credits and a return to title. The charge and capture ran before the final buffer change, and the ending was replayed afterward.

Three regression passes each checked 2,505 kit blobs, 28 domain entries, five Nexus documents, both rebuilt vendor bundles, 132 tests and three public-order campaign traversals. The campaign results agreed across passes.

| Route | Battles won | Rounds | Capitals | Chapter retries |
| --- | ---: | ---: | ---: | ---: |
| Frontier | 72 | 455 | 12 | 0 |
| Conquest | 120 | 731 | 12 | 0 |
| Veteran | 72 | 536 | 12 | 1 |

The models are procedural Blender geometry with rigid animation groups. The mist uses animated depth-tested layers. These runs establish functional coverage on Chromium software rendering. They leave physical-device frame pacing, long-session memory, thermal limits and independent visual review open.

---

## Earlier commander revision

The earlier build was [d646853e](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/commit/d646853efca1f3a3c07c3afdff2c077e460d362f). The [plan](plan.md), [production spine](.agent/cavalry-of-rome-spine-v0.0.1.jsonl), [domain inventory](DOMAINS.md) and [test instructions](tools/README.md) describe the implementation and how to reproduce these results. The prior audit used e8e98ed. Historical reports below refer to earlier builds.

**Browser captures** from local Chromium using software graphics during integration and review. The small Gallia view includes the corrected labels. The Latium view shows the two river crossings at Portus. The victory capture follows a legal final battle.

[Opening lookout](review/commander/lookout.jpg) · [Gallia on a phone viewport](review/commander/gallia.png) · [Latium battlefield](review/commander/latium.jpg) · [Triumph and credits entry](review/commander/triumph.jpg)

## Campaign and game loop

Start in Italia. Command a formation, take a legal two-hex path and strike. The preview, event, counter and resulting strength use the shared combat rules. A wooded step no longer awards a cavalry charge. Capture Tibur to change its standard and reopen the saved map. Rest, recruit, spend doctrine cards, choose a chapter legacy, recover after a failed chapter and bring surviving formations to Rome.

All three traversals submitted legal commands to the campaign service. The count for a completed campaign excludes discarded chapter ledgers. The action total includes retries. The full route earned every theater order. These orders use distinct objectives, commander tactics and consequences in the existing hex system. For example, the first grain escort checks that no formation was lost in the relevant capture. It does not add a separately controlled cart.

| Route | Commands | Battles won | Rounds | Retries | Capitals | Optional orders |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Frontier | 3,199 | 72 | 455 | 0 | 12 | 6 |
| Conquest | 5,090 | 120 | 731 | 0 | 12 | 12 |
| Veteran | 4,148 | 72 | 536 | 1 | 12 | 6 |

From 33 legal checkpoints the browser tests exercise the map and first engagement in all twelve theaters, a two-hex charge and attack, the winning order at Tibur, captured territory after reload, the final order at Rome, chronicle, credits and return to title. The long campaigns ran through the engine in Node. Chromium used representative saves so a rendering failure can be reproduced without replaying hours of campaign progress.

## Five correction passes

| Review | Evidence and plan | Change and recheck |
| --- | --- | --- |
| 1. Cost | The first updated battle submitted 128 draws. Combine tile and command geometry and retain unchanged poses. | Reused three instanced overlay buffers, retained troops between selections and reduced cylinder detail at distance. A lower-detail Tibur replay submitted 33 draws before charge. These are different settings. |
| 2. Art | The shader used larger maps but an old surface descriptor still reported 128. Several crops also shared one hinge. | Unified the seven thresholds and 1,024 / 2,048 resolutions. Soil uses world coordinates. Fine detail fades by footprint. Every crop now has a distinct pivot. The 83-model assembly test verifies finite pose changes and shared hull matrices. |
| 3. Controls | Two labels overlapped in Gallia at 390 CSS pixels. The old ocean ended within portrait view. | Extended the ocean, relief and sky. Fit measured pennants around the controls. Rechecked Gallia in WebGPU and measured all 12 sets of labels at widths 320, 390, 812, 1,366 and 1,920. No overlap in those 60 layouts. Two still captures following a pan matched byte for byte. |
| 4. Feedback | A WebGPU software frame took long enough to miss the entire impact. | Retain a representative delayed pose and show a late burst once. On replay the charge reached 40 live particles. The WebGL2 run reached 78. Verify bounded concurrent emitters and one sound per event in presentation.test.mjs. |
| 5. Ending | The twelfth earned banner was partially clipped on a compact victory sheet. | Fit all twelve pennants, widen the ridge under the column and move the gate behind the rider. Replayed the last battle in WebGPU at 826 × 589. Confirmed the twelve banners fit, credits opened and the title offered Continue. |

## Repeated checks

Three regression runs each matched 2,505 kit blobs, checked the 28-domain inventory, parsed the five typed documents, rebuilt both vendor modules byte for byte, passed all **128 tests** and completed each route above with identical summaries. The three browser paths were tested separately during integration. The existing Pages job runs the Node suite on deploy.

* WebGPU and WebGL2 rendered the opening, map and combat. Both exercised a charge, reload, closing battle and credits. The 12-theater map and battle sweep ran on WebGL2. The simplified board completed a withdrawal, journal and restart with storage unavailable.
* The object registry produced 32 settlement variants, 24 formations, six standards and 21 landscape models. Three or four silhouettes per family share instance geometry, material responses, hinge motion and depth-tested ink. A fixed view can be stable while motion still needs independent inspection.
* Chromium decoded all eight original music loops and twelve effects and ambience files. The mixer uses spatial one-shots and separate buses. The score movements last about 16–18 seconds. They loop with fades.
* The earlier runtime package identified itself as 0.0.5. The graphics provider uses Three.js. Source kits remain outside the shipped site. The [existing deployment job](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/runs/52180840266) publishes the static folder.

**Open qualification.** Software rendering was slow, with intervals above 300 ms during some concurrent charge tests. This does not establish 60 fps at desktop 1080p, 30 fps on a physical phone, 4K stability or flicker-free motion on every GPU. Check real devices, long-session memory, high-speed camera paths, independent human play and audio mastering before claiming AAA release quality. The standalone multiplayer server remains a separate deployment.

---

## Earlier release record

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

### Production work identified in the earlier review

1. Establish frame-time and memory budgets on physical phones, integrated graphics and desktop GPUs. Profile long sessions and use the data to set quality tiers.
2. Give the cavalry, infantry and garrisons individual high-detail models, animated rigs, close-view materials and LOD transitions. Review each family at gameplay and inspection distances.
3. Diversify the road layouts and chapter objectives. Test recruitment, route comprehension and late attrition with independent players on both difficulties.
4. Complete the native service work recorded in [the domain inventory](DOMAINS.md). Validate the separate match server with two remote clients before presenting online matches as a hosted feature.
