# The Cavalry of Rome • Production plan

## Player promise and scope

Read a defended road from above, commit the cavalry, see who survives, then use that ground to change the next battle. The setting is a fictional campaign inspired by Roman geography. The initial test is whether an unfamiliar commander can see an open route and commit an army without consulting documentation.

Work only in the sandbox and ship to LuminaryLabs-Publish/TheCavalryOfRome on main. Leave both workflow files and the archived snapshot intact. The existing Pages job tests and publishes cavalry-of-rome. Use fast-forward commits. Restore the previous entry point from 5d50d345 if the campaign fails to boot. Keep independent multiplayer reachable and its server contract intact. No external match hosting is part of this repository deployment.

## Audit and changes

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
