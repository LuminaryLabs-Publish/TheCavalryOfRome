# The Cavalry of Rome • Production plan

The [world implementation and qualification record](WORLD.md) tracks the current seven goals, campaign checks and open risks. The earlier production plan follows for context.

## Commander revision • production order

Baseline e8e98ed passed 110 tests but counted movement cost as distance. Restore the low approach and the commander’s view from GAMEPLAN.md, retain legal campaign orders and restore stored games. Keep the public static host and its existing workflows. Start with the road to Tibur. Expand only the shared systems through all twelve theaters. See [the review](REVIEW.md) for evidence and limitations.

| Step | Deliverable | Exit check |
| --- | --- | --- |
| 1 | One linear-light ramp with seven derivative-filtered crossings, independent fill, rim and highlight | Both backends draw the same graph. Validate the material and packed noise channels. |
| 2 | Smooth hull normals, shared pose, screen scale, depth testing and no ink on transparent effects | Test fixed views, camera extremes and pose changes. |
| 3 | 32 settlements, 24 formations, six standards and 21 landscape variants | Inspect silhouettes, tiers, contacts and deterministic identity across moves. |
| 4 | Opening lookout, biome relief, roads, shore, far hills and sky | Inspect each map, battle, zoom and portrait framing. |
| 5 | Flag-based commands, support drawer, charge forecast, hand, journal and keyboard navigation | Resolve label collisions and return focus after commands. |
| 6 | Accepted order paths, mounted and foot gaits, strikes, counters, retreat, rally, raised standards, sails and wind | Timing and reduced motion must leave game state untouched. |
| 7 | Concurrent weather, world and combat effects | Bound the pool, keep late impacts visible and dispatch sound once. |
| 8 | Score, effects, ambience and night controls | Decode local files in the browser, check credits and stop sound while hidden. |
| 9 | Twelve unique roads, commanders and secondary orders | Complete both difficulties and all 120 conquests using legal actions. |
| 10 | Start, saved return, failure, retry, chapter legacy, triumph, chronicle, replay and credits | Use real battle checkpoints from the opening and final theater. |
| 11 | Persistent tactical overlays, terrain detail and recoverable performance tiers | Compare draw submissions and test slow-frame behavior. Reserve hardware budgets for device testing. |
| 12 | Five correction cycles, three regression runs and GitHub Pages | Match the tree and bundles, preserve the workflows and verify publication. |

For a rollback, restore the audited entry and its compatible modules together from e8e98ed with a new forward commit. Export saves first. Preserve the current branch history and workflow files.

## Player promise and scope

Read a defended road from above, commit the cavalry, see who survives, then use that ground to change the next battle. The setting is a fictional campaign inspired by Roman geography. The initial test is whether an unfamiliar commander can see an open route and commit an army without consulting documentation.

Work only in the sandbox and ship to LuminaryLabs-Publish/TheCavalryOfRome on main. Leave both workflow files and the archived snapshot intact. The existing Pages job tests and publishes cavalry-of-rome. Use fast-forward commits. Restore the previous entry point from 5d50d345 if the campaign fails to boot. Keep independent multiplayer reachable and its server contract intact. No external match hosting is part of this repository deployment.

## Historical foundation

At 5d50d345 the strategic host uses a local runtime imitation and remote Three imports, a test-speed march and a tactical iframe. Its README opens with outdated lane controls. The campaign lacks a multi-theater arc, resilient saves and a final victory. Terrain, existing miniature models, troop identity, AI, doctrine economy, validated battle results and multiplayer are valuable prior work. The 96 existing tests pass. Keep those suites and the legacy host as a rollback path.

1. **Establish the runtime.** Verify the public NexusEngine 0.0.7 branch commit and MIT license separately from private kit sources. Bundle the actual runtime, Sequence and simulation dependencies locally. Bind product systems through services. Check typed inputs, invalid actions, ownership and detached snapshots. Preserve upstream version metadata.
2. **Prove the Sabine Road.** Build a controllable 3D theater with a home fort and two plausible routes. Show benefits, garrisons and costs before commitment. Deploy troops into a connected battlefield. Verify move, strike, rally, cards, end turn, AI reply, retreat, casualties, territory and reload. Compare the view with the intended choice at desktop and phone sizes.
3. **Build the war.** Author twelve theaters with ten contested sites each. Distinguish their weather, routes, terrain, economies, defenders, commanders and story. Allow optional conquests, sustained loss, recovery, progression choices, failure, chapter retry, final settlement and replay. Check every route, board and objective. Exercise an entire campaign through the rules.
4. **Art and feedback.** Use editable Nexus factories for terrain, roads, architecture, foliage, cavalry, infantry, water, standards, and particle events. Check scale, grounding, collision and visibility. Shape the scene with warm directional light, cool sky fill, shadows, material variation, highlights, distance haze, weather and moving flags. Use board highlights, contextual text, sound, camera response and impact particles to distinguish movement, damage and capture. Give priority to legibility over effect density.
5. **Deliver the interface.** Provide onboarding, keyboard and touch access, clear focus and hit areas, readable contrast, motion and audio controls, help, save recovery and an ending with replay. Keep the battle hand and action budget visible. Test small screens, viewport changes, missing graphics, stale input and failed storage.
6. **Review and release.** After integration make five gap → plan → change → check cycles covering play, art, reliability, accessibility and delivery. Then retrace the entire request three times against source, execution and delivery evidence. Record findings and remaining gaps. Verify remote main, both unchanged workflow blobs, Pages job and served build. Automated checks cannot certify AAA art, hardware budgets or independent player acceptance.

## Domain coverage and dependencies

Use the pinned catalog for names and applicability. Runtime owns time and service registration. Sequence resolves typed production operations. Game state owns orders and turn transitions. Simulation and spatial logic govern positions, resource flow and particle motion. Actor and AI logic must share legal combat. Authoring and composition produce the scene and encounters. Presentation, input, audio and graphics share a projection of that state. Keep network authority with the existing server. Keep build tools and private authoring packages outside the shipped runtime. Track each native, custom or unused domain honestly. Do not start unrelated device or network services just to mark a row complete.

## Recovery and acceptance

A failed build blocks the entry switch. Reproduce at the smallest failed boundary, correct it and rerun dependents. Retain recoverable saves if storage fails. A failed public deployment is distinct from a pushed commit. Report the actual failure and leave workflows untouched. Evidence belongs in the repository review record and repeatable tests. The active spine links each decision to its consequence and next check.

## Blender production pass

Retain the commander silhouette, palette, eight painted bands and stable ink. Begin in Tibur. Qualify the mounted officer at an angle and in profile before using the same process on the other families. Keep the engine responsible for model identity, climate, input and combat poses.

| Review | Gap | Change and acceptance |
| --- | --- | --- |
| 1 | Coarse mount and equipment | Section the horse and build out tack and armor. Reopen the native scene and GLB and check both views. |
| 2 | Thin tree and town silhouettes | Author nine tree variants at three resolutions and complete the other 74 models at two resolutions. Validate geometry and inspect the whole gallery. |
| 3 | Polygonal horizon | Round the foothills, sample roots on the same terrain grid and drift weather-matched mist behind orders. Compare a frozen camera at two times. |
| 4 | Cost at distance and risk of separating ink | Match tiers to zoom, instance repeated forms, deform outlines with their painted mesh and test that revisiting a pose introduces no drift. |
| 5 | Delivery and fallback | Rebuild the close-up archive from the native source, test zoom and incomplete downloads, revisit the twelve maps and fields and recheck the deployed tree. |

Repeat the automated suite and three campaign routes three times. Compare final outputs to detect changes to combat results. [Source and modeling procedure](art/README.md)

## The campaign before release

The Nimble Fox package is on hold. Starting point is 408073b3. Keep the Roman standards, small painted figures, eight tones, campaign save and branch history. The game should let a player recognize the place they marched to, choose a strategy and follow its consequence on the field.

| Pass | Observation and change | Acceptance |
| --- | --- | --- |
| 1 | The battle masks its terrain. Connect the site, road and defenses to the same Nexus scenery output used by Tibur. | Ground the road, show the destination, preserve all legal cells and sight blockers. |
| 2 | Repeated fields lack local character. Extend the treatment to every site and its climate. Detail the march routes, riverbanks, fords and coast. | Compare close, overview, wet and dry scenes. Inspect 120 battle layouts. |
| 3 | Action symbols obscure the units. Add worn standards, clear previews, cavalry articulation and weapon follow-through. | Trace legal paths, attack, return to rest and disable motion. |
| 4 | The briefing rarely changes the next action. Connect optional orders to tactics and the chronicle. | Exercise both alternatives in all chapters, reload and replay the unchanged default campaign. |
| 5 | Look for integration failures in the served game. Correct them before delivery. | Test input and saves, fallback, both renderers, multiple viewports, campaign paths and published source. Repeat the full automated suite and all three campaign routes three times. |

Release to the existing main branch only. Preserve workflow files, multiplayer, art archives and legacy entry. Roll back as a forward fix using the complete baseline runtime and its compatible save reader.
