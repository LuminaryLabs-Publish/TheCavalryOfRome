// Sweep every story destination in both difficulties and in each formation.
// Synthetic ownership unlocks the test site. All subsequent orders go through
// the shipped campaign API. Traversal tests cover earning access normally.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { openGame, validate } from "../cavalry-of-rome/imperium/campaign.mjs";
import { point } from "../cavalry-of-rome/imperium/war.mjs";
const docs = Object.fromEntries(
  [
    "theater",
    "field",
    "landscape",
    "routes",
    "settlement",
    "maneuver",
    "siege",
    "aftermath",
    "frontier",
    "eagles",
  ].map((k) => [
    k,
    JSON.parse(
      readFileSync(
        new URL("../cavalry-of-rome/imperium/" + k + ".nexus", import.meta.url),
      ),
    ),
  ]),
);
const game = (await openGame(docs)).n.campaign;
const opening = game.getState();
const receipt = new Map();
const fields = Array.from({ length: 120 }, (_, i) => i);
const policy = ["breach", "blockade", "parley"];
let checked = 0,
  matched = 0,
  capitals = 0;
for (const sweep of [fields, fields.slice().reverse()]) {
  for (const k of sweep)
    for (const difficulty of ["normal", "veteran"])
      for (const stance of [0, 1, 2]) {
        const target = 1 + (k % 10),
          chapter = Math.floor(k / 10),
          lane = (k + stance) % 3;
        const state = {
          ...structuredClone(opening),
          chapter,
          target,
          difficulty,
          held: Array.from({ length: 10 }, (_, i) => i).filter(
            (i) => i !== target,
          ),
        };
        await game.command({ type: "frontier-story", state });
        await game.command({ type: "formation", i: stance });
        await game.command({ type: "survey", site: target, range: 2.5 });
        await game.command({ type: "approach", lane });
        if (target === 10)
          await game.command({ type: "siege", plan: policy[stance] });
        const preview = await game.scout();
        await game.command({ type: "pledge" });
        const s = await game.command({ type: "march" });
        const b = s.session.battle.battle;
        assert.equal(s.session.wing ?? 0, lane);
        assert.equal(s.session.writ, true);
        assert.equal(b.land.cells.length, 61);
        if (target === 10) {
          assert.equal(b.investment.plan, policy[stance]);
          capitals++;
        }
        const rivals = b.units
          .filter((u) => u.side === "defender")
          .map(({ q, r, type }) => ({ q, r, type }));
        assert.deepEqual(rivals, preview.garrison);
        const own = b.units.filter((u) => u.side === "attacker");
        if (lane)
          assert.equal(
            own.sort(
              (a, b) => (lane === 1 ? 1 : -1) * (point(a)[0] - point(b)[0]),
            )[0].type,
            "heavy",
          );
        const key = [k, difficulty, stance].join("/");
        const wire = JSON.stringify(s);
        validate(JSON.parse(wire));
        if (receipt.has(key)) {
          assert.equal(
            receipt.get(key),
            wire,
            "Deployment changed under reverse order at " + key,
          );
          matched++;
        } else receipt.set(key, wire);
        checked++;
      }
}
assert.equal(checked, 1440);
assert.equal(matched, 720);
assert.equal(capitals, 144);
console.log(
  JSON.stringify({
    unique: receipt.size,
    orders: checked,
    identicalReverse: matched,
    capitalDeployments: capitals,
  }),
);
