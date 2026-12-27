import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngine } from "../vendor/runtime.mjs";
import { artOps, height } from "../imperium/atelier.mjs";
import { mapFor } from "../imperium/war.mjs";
const e = createEngine({ sequence: { operations: artOps } });
const load = (name) =>
  e.n.sequence.prepare(
    JSON.parse(
      readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
    ),
  );
test("all theater recipes resolve, grounded cities and nonempty geometry", async () => {
  const atelier = load("atelier"),
    scenery = load("scenery");
  for (let i = 0; i < 12; i++) {
    const map = mapFor(i),
      models = Object.assign(
        {},
        ...Object.values(await atelier.run({ climate: map })),
      );
    const { placements, ground } = await scenery.run({
      request: { map, battle: null },
    });
    for (let p of placements)
      assert.ok(models[p.model]?.length && Number.isFinite(p.y), p.model);
    for (let p of map.sites)
      assert.ok(height(ground, p.x, p.z) > 0, map.title + " " + p.name);
    for (let rank of ["light", "medium", "heavy"])
      assert.ok(models["attacker" + rank].length > 20);
  }
});
test("deterministic engine particles", async () => {
  let fx = load("effects");
  const a = {
    definition: {
      id: "dust",
      emitters: [{ id: "dust", count: 8, lifetimeTicks: 30 }],
    },
  };
  const result = await fx.run(a);
  assert.equal(result.frames[0].particles.length, 8);
  assert.deepEqual(result, await fx.run(a));
});
