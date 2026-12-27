import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngine } from "../vendor/runtime.mjs";
import { artOps, groundContact } from "../imperium/atelier.mjs";
import { survey, landmarkFor } from "../imperium/survey.mjs";
import { mapFor, encounter, point } from "../imperium/war.mjs";
import { bearings } from "../imperium/bearings.mjs";
import { Group } from "../vendor/graphics.mjs";

test("every road ends at its province and each field carries its objective, cover and crossings", () => {
  const seeds = new Set();
  for (let chapter = 0; chapter < 12; chapter++) {
    const map = mapFor(chapter);
    const { chart } = survey({ request: { map } });
    for (const [i, [a, b]] of map.edges.entries()) {
      const p = chart.routes[i];
      for (const [n, v] of [
        [a, p[0]],
        [b, p.at(-1)],
      ]) {
        const site = map.sites[n];
        assert.ok(Math.hypot(site.x - v[0], site.z - v[1]) < 1e-5);
      }
    }
    for (let target = 1; target <= 10; target++) {
      const { board } = encounter({ chapter, target, roster: [], stance: 0 });
      const features = board.featureCells;
      const { chart: g } = survey({
        request: { map, battle: { features, target } },
      });
      seeds.add(g.seed);
      assert.equal(g.site, map.sites[target].name);
      assert.equal(g.settlements[0].model, landmarkFor(map.sites[target]));
      assert.equal(g.cells.length, 61);
      for (const p of g.settlements)
        assert.ok(Math.hypot(p.x, p.z) - p.scale > 7.9);
      assert.equal(
        !!g.channel.length,
        features.some((x) => x.type === "river"),
      );
      for (const f of features) {
        const cell = g.cells.find((c) => c.q === f.q && c.r === f.r);
        assert.equal(cell.type, f.type);
        const [x, z] = point(f);
        if (f.type === "road")
          assert.ok(g.routes[0].some(([a, b]) => a === x && b === z));
        if (f.type === "bridge" || f.type === "river") {
          const [u, v, w] = g.channel[Math.round((x + 16) * 8)];
          assert.ok(Math.abs(u - x) < 0.064 && Math.abs(v - z) < w);
          if (f.type === "bridge") assert.ok(Math.abs(v - z) + w < 0.84);
        }
      }
    }
  }
  assert.equal(seeds.size, 120);
});
test("Nexus scene binds the chosen objective and plants its corners on a level terrace", async () => {
  const scene = createEngine({
    sequence: { operations: artOps },
  }).n.sequence.prepare(
    JSON.parse(
      readFileSync(new URL("../imperium/scenery.nexus", import.meta.url)),
    ),
  );
  for (let chapter = 0; chapter < 12; chapter++) {
    const map = mapFor(chapter),
      target = chapter === 0 ? 1 : 10;
    const { board } = encounter({ chapter, target, roster: [], stance: 0 });
    const { ground: g, placements } = await scene.run({
      request: { map, battle: { target, features: board.featureCells } },
    });
    assert.equal(g.chart.site, map.sites[target].name);
    for (const { x, z, model, scale, y } of g.chart.settlements) {
      assert.ok(
        placements.some((p) => p.x === x && p.z === z && p.model === model),
      );
      for (const dx of [-0.47, 0.47])
        for (const dz of [-0.47, 0.47])
          assert.ok(
            Math.abs(groundContact(g, x + scale * dx, z + scale * dz) - y) <
              0.025,
          );
    }
    for (const c of g.chart.cells)
      assert.ok(Math.abs(groundContact(g, ...c.xy) - 0.058) < 0.0001);
  }
});
test("route studs are bounded and discarded on deselect", () => {
  const root = new Group();
  let dirty = 0;
  const preview = bearings(root, () => dirty++);
  const mesh = root.children[0];
  assert.equal(mesh.count, 0);
  preview([
    [1, 0],
    [0, 1],
    [-1, 2],
  ]);
  assert.ok(mesh.count > 0);
  const a = mesh.instanceColor.array.slice(0, 3);
  preview(
    [
      [1, 0],
      [0, 1],
      [-1, 2],
    ],
    true,
  );
  assert.notDeepEqual(mesh.instanceColor.array.slice(0, 3), a);
  preview([
    [0, 0],
    [100, 100],
  ]);
  assert.equal(mesh.count, 96);
  preview([]);
  assert.equal(mesh.count, 0);
  assert.equal(dirty, 4);
});

test("a Rhine crossing carries a continuous river and planted reeds with bounded drift", async () => {
  const { meadow } = await import("../imperium/meadow.mjs");
  const { watercourse } = await import("../imperium/fresco.mjs");
  const { inkStudio } = await import("../imperium/ink.mjs");
  const scene = createEngine({
    sequence: { operations: artOps },
  }).n.sequence.prepare(
    JSON.parse(
      readFileSync(new URL("../imperium/scenery.nexus", import.meta.url)),
    ),
  );
  const chapter = 5,
    target = 1;
  const { board } = encounter({ chapter, target, roster: [], stance: 0 });
  const input = {
    request: {
      map: mapFor(chapter),
      battle: { target, features: board.featureCells },
    },
  };
  const { ground: g, clumps, rig } = await scene.run(input);
  assert.deepEqual(clumps, (await scene.run(input)).clumps);
  assert.ok(clumps.some((c) => c[4] === 1));
  for (const [x, y, z, , kind] of clumps) {
    assert.ok(Math.abs(y - groundContact(g, x, z)) < 1e-5);
    if (kind === 1)
      assert.ok(
        !g.chart.cells.some(
          (c) => c.type === "bridge" && Math.abs(c.xy[0] - x) < 0.69,
        ),
      );
  }
  const root = new Group();
  const breeze = meadow(root, clumps, g.biome, g.chart.seed);
  const flow = watercourse(root, g.chart, inkStudio(), rig.materials.sea);
  const [plants, stream] = root.children;
  assert.equal(stream.geometry.index.count, (g.chart.channel.length - 1) * 48);
  assert.ok(
    stream.geometry.attributes.normal.array.every(
      (v, i) => i % 3 !== 1 || v > 0.99,
    ),
  );
  flow(2);
  assert.ok(stream.material.userData.flow.value.x < 0);
  breeze(21, true);
  assert.equal(plants.visible, false);
  breeze(22, false);
  assert.equal(plants.visible, true);
  assert.ok(plants.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(plants.geometry.attributes.tip.array.some((n) => n > 0));
});
