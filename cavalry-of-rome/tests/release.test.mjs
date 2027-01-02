import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { capacity } from "../imperium/campaign.mjs";
import {
  createEncounterCombatState,
  performCombatAction,
} from "../tactical/hex-combat.mjs";

test("promotion protects strength without reducing attack at equal health", () => {
  const encounter = {
    active: true,
    board: {
      radius: 3,
      cells: [
        { unitId: "v", unitType: "heavy", q: 0, r: 0, side: "attacker" },
        { unitId: "e", unitType: "medium", q: 1, r: 0, side: "defender" },
      ],
    },
  };
  for (const [wins, max] of [
    [0, 6],
    [2, 6],
    [3, 7],
    [7, 7],
    [8, 8],
    [119, 8],
  ]) {
    assert.equal(capacity({ wins }), max);
    const s = createEncounterCombatState(encounter);
    s.units[0].maxStrength = max;
    const hit = performCombatAction(s, {
      type: "attack",
      unitId: "v",
      targetUnitId: "e",
    });
    assert.ok(hit.accepted);
    assert.equal(hit.events[0].damage, 4);
  }
});
test("the default entry and all twelve typed documents ship inside the static root", () => {
  const root = new URL("../", import.meta.url),
    get = (p) => readFileSync(new URL(p, root), "utf8");
  const html = get("index.html");
  assert.match(html, /imperium\/main\.mjs/);
  assert.doesNotMatch(html, /https?:\/\//);
  for (const file of [
    "imperium/style.css",
    "imperium/opening.mjs",
    "imperium/opening.webp",
    "imperium/survey-loader.mjs",
    "imperium/survey-worker.mjs",
    "src/terrain-samples.mjs",
    "imperium/crest.svg",
    "imperium/march.mp3",
    "vendor/graphics.mjs",
    "vendor/runtime.mjs",
    "legacy.html",
    "multiplayer/index.html",
  ])
    assert.ok(existsSync(new URL(file, root)), file);
  const docs = new Set();
  for (const name of ["theater", "field", "atelier", "scenery", "effects","landscape","routes","maneuver","siege","settlement","aftermath","frontier"]) {
    const doc = JSON.parse(get("imperium/" + name + ".nexus"));
    assert.ok(doc.steps.length > 0);
    docs.add(doc.id);
  }
  assert.equal(docs.size, 12);
});
