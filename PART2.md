# The Cavalry of Rome | Part 2

Part 2 builds on `51a0f93e186c`. The checks below describe the sandbox build before publication. [Play on Pages](https://luminarylabs-publish.github.io/TheCavalryOfRome/) or [check the deployment history](https://github.com/LuminaryLabs-Publish/TheCavalryOfRome/actions/workflows/deploy-pages.yml).

## Play the route

Start Standard. Choose Tibur for supplies or Fidenae for coin. Reopen a road for its orders. At Camp, recruit heavy cavalry and open Roma under Construction to build a granary. Choose Wedge, ride near Tibur and press V or tap Scout. Compare the defenders with the high ground and choose the left wing. The optional distinction asks for a cavalry charge and a win. March, deploy, give orders or use Delegate. After a win, acknowledge the report, inspect the occupied town, repair damage and resume from a reload.

Direct March, Engage and the original formation remain available. Scouting and distinctions are optional. The campaign command processes every change. The tactical engine owns the formation, its legal actions and casualties. The much larger ranks are visual representations. The additional soldiers do not grant extra turns or independent orders.

## Twelve passes

| Pass | What changed |
| --- | --- |
| 1. Loading and rendering | Yield during terrain assembly, prepare the destination during the march, index near props by tile, filter distant instances by camera and reduce horizon geometry. |
| 2. Terrain | Retain the original height survey. Add regional pigment, slope and altitude shading, cached terrain grain, moving water highlights, lower haze and an outer coastline. |
| 3. Provinces | Pick the ground below the cursor. Trace local territory and open roads over the hills. The two opening rewards stay visible even when a flag is outside the camera. |
| 4. Reconnaissance | Scout within about 390 m. Show the actual enemy deployment, then assign cavalry to a wing using the original legal starting cells. |
| 5. Settlements | Show workers, crops, flags, construction and damage. A held, repaired settlement can build one granary, palisade or infirmary for 24 denarii. |
| 6. Army scale | March columns on the existing road, preserve the officer animations and show instanced ranks that shrink with strength. Rear formations show the scale of the army. |
| 7. Combat | Add one reserve call from round two for a wounded formation. It costs one campaign supply and one Command. Optional challenges vary enemy tactics on even rounds. Strongholds show breach, parley and blockade states. |
| 8. Campaign | A Nexus dispatch sequence assigns each of 120 sites a landmark, chapter briefing, challenge and counter from twelve theater profiles and ten rotating challenges. Original story objectives, councils and reward paths remain. |
| 9. Progression and Frontier | Appoint a veteran after three wins. Senior rank follows at eight wins. Release prisoners for morale or exchange them for a soldier. Frontier sites remember construction and reactivate it under Roman control. |
| 10. Presentation | Follow the column into the battlefield with a ground target. Keep weather and existing combat effects. Add paced footsteps, event cues, a visible objective and optional battle captions. |
| 11. Controls and recovery | Separate road choices from touch navigation. Space battle badges around move targets. Add validated story file export and confirmed restore. The Frontier slot stays separate. |
| 12. Qualification | Exercise the campaign, replay deployments, verify the old survey, inspect real browser renders and check migration and recovery. See the local evidence below. |

## Review findings

1. **First choices.** The initial view hid Fidenae outside the camera. Both rewards are now present at entry. The mobile camera controls occupy a separate area. Scouting shows defender positions and the new control states use higher contrast.
2. **Progression and balance.** The first distinction originally repeated the no-loss bonus. Tibur now rewards a successful charge. Automated conquest reached all 120 victories with and without optional orders. These runs demonstrate reachability under specific policies. Human difficulty and pacing still need playtesting.
3. **Presentation.** A slow transition briefly exposed sky. The camera now tracks an interpolated ground subject. The march stays skippable. Active river banks have their own terrain-following strips after two crossings appeared too faint.
4. **Stress and recovery.** An early comparison treated negative zero as different after JSON serialization. The test now compares the stored representation. Invalid headquarters data falls back to the previous valid story. The browser exercised save, reload, export and confirmed restore in isolated profiles.
5. **Whole journey.** A real pointer test found an enemy badge overlapping a legal cavalry move. The tactical view now uses the same collision-aware placement as the overview. The browser replay selected a formation, rode into the legal cell and struck the enemy. The campaign API covered the full story. Browser tests used fresh starts and earned checkpoints.

## Sandbox evidence

The images in `review/part2` were rendered by the game. The five matched pairs use the same Chromium viewport, camera positions, standard campaign, recruitment and formation. Separate images show mounted intelligence, a chosen wing, the march and Maroneia's bridge line.

- 201 automated tests passed, including the existing campaign, standalone multiplayer and tactical tests.
- Before placement, all four original geometry buffers matched revision `7db5c16f`. The shared terrain retained 7,320 tactical centers, 129 accessible bridge cells and zero overlapping sites. The separate clearance sweep checked 1,920 corners.
- The deployment sweep covered 120 sites, three formations and two difficulties. All 720 states matched when replayed in reverse order. This sweep grants synthetic access to isolate each site. Full campaign traversals use normal progression.
- The ordinary conquest recorded 120 wins, all twelve capitals and 775 rounds with one chapter retry. The short Standard and Veteran routes each recorded 72 wins. Two further conquests accepted distinctions with each council policy.
- Frontier exercised 10,000 seeds, 1,000 sector crossings and 100 simulated wars. The 100 outcomes included 53 captured capitals, 40 treaties and seven defeats.
- Chromium rendered 12 overlooks, 12 mounted entries and 12 battlefields. WebGL2, WebGPU and the simplified fallback were exercised using software rendering. One browser route captured Tibur and reloaded. A second built in Roma, scouted from the saddle, changed deployment, accepted a distinction, resumed battle, captured the town and round-tripped the story file. Withdrawal returned to the saved rider location.

## Matched views

The original and new renderers submitted these counts at the same camera positions, targets and canvas sizes. The game draws more units and landscape details in the new views. Fewer triangles came with more draw calls in every pair.

| View | Part 1 triangles | Part 2 triangles | Reduction | Draw calls, before and after |
| --- | ---: | ---: | ---: | ---: |
| Overlook | 1,305,757 | 971,437 | 25.6% | 511 to 539 |
| Riding | 1,424,568 | 1,152,648 | 19.1% | 231 to 243 |
| Battle | 760,417 | 585,965 | 22.9% | 135 to 143 |
| Captured | 1,239,823 | 929,043 | 25.1% | 302 to 339 |
| Restored | 1,316,437 | 983,551 | 25.3% | 523 to 552 |

The matched Tibur battle had 506 miniature figures, including 264 in the rear ranks. The separate high-detail WebGPU deployment had 1,084 figures, including 864 in the rear ranks. Each formation still takes a single order. The high-detail deployment used a different roster and is excluded from the comparison.

The Frontier browser test completed a treaty, crossed into the next sector, reloaded the battle and withdrew without creating a story save on both WebGL2 and the simplified board. The browser also exercised a cavalry charge, Rome's last strike and the credits through campaign checkpoints.

[results.json](review/part2/results.json) records campaign runs, camera positions, renderer counts, survey checks, the 217-file local package digest and 16 image digests.

## Reproduction

Use Node and the browser dependencies described in `tools/README.md`. Set `CHROMIUM` to the local browser executable. Run these commands from the repository root.

```sh
(cd cavalry-of-rome && npm test)
node tools/deployment-check.mjs
node tools/ground_check.mjs
node tools/traverse.mjs conquest
node tools/traverse.mjs veteran
node tools/traverse.mjs frontier
PLEDGE=1 node tools/traverse.mjs conquest --council=0
PLEDGE=1 node tools/traverse.mjs conquest --council=1
node tools/frontier-check.mjs
python tools/survey_check.py
python tools/atlas_check.py
python tools/atlas_check.py ride
python tools/valley_check.py campaign
python tools/valley_check.py staff phone
python tools/valley_check.py march motion
python tools/valley_check.py march gpu
python tools/qualify.py webgl journeys
python tools/ride_check.py
python tools/world_check.py
python tools/world_check.py fallback
```

Use `CAPTURE` for each output directory. For the baseline campaign, set `SOURCE` to the original checkout's `cavalry-of-rome` directory. The survey comparison requires Three.js 0.185.0 and the original revision in the local history.

## Scope of the audit

The design review follows a single continuous world and keeps the separate multiplayer and legacy entry points. The local packaging check uses only the application directory, under the same project path as Pages. The existing Pages workflow runs separately on pushes to main. Its status and the live build require separate verification.

Software rendering showed occasional graphics-driver queue warnings and slow frames. Triangle counts describe geometry submitted at fixed views. They do not establish sustained frame rates, thermal behavior, battery use, long-session stability or a human playthrough on physical devices.
