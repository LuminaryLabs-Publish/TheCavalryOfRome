import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../vendor/graphics.mjs";
import { openGame } from "../imperium/campaign.mjs";
import {
  toWorld,
  toField,
  placementOp,
  anchorsFor,
  prepareDistrict,
  migratePose,
} from "../imperium/valley-space.mjs";
import { mapFor } from "../imperium/war.mjs";
import { surveyMesh, waterways, triangle } from "../imperium/valley-mesh.mjs";
import { roadsFor } from "../imperium/valley-roads.mjs";
const load = (name) =>
  JSON.parse(
    readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
  );
const docs = Object.fromEntries(
  [
    "field",
    "theater",
    "landscape",
    "routes",
    "settlement",
    "maneuver",
    "siege",
    "aftermath",
    "frontier",
    "roam",
    "range",
    "valley",
  ].map((k) => [k, load(k)]),
);

test("theater transforms survive a mid-battle reload and preserve all 120 surveys", async () => {
  const first = await openGame({ ...docs, operations: [placementOp] });
  const state = await first.n.campaign.command({ type: "march" });
  const engine = await openGame({ ...docs, state, operations: [placementOp] });
  const before = engine.n.campaign.getState();
  const regions = [];
  for (let chapter = 0; chapter < 12; chapter++)
    regions.push(await engine.n.campaign.ridingGround({ chapter }));
  const sites = anchorsFor(regions, 58);
  const recipe = engine.n.sequence.prepare(docs.valley);
  const {
    plan: { slots, spec },
  } = await recipe.run({ anchors: { sites, excluded: [] } });
  const layouts = regions.map(() => []);
  assert.equal(slots.length, 132);
  assert.equal(slots[0].scale, 1);
  let fields = 0,
    cells = 0,
    routes = 0;
  sites.forEach((s, i) => {
    const p = slots[i];
    layouts[s.chapter][s.i] = p;
    assert.ok(
      Math.max(Math.abs(p.x), Math.abs(p.z)) + p.r < spec.span / 2 / spec.unit,
    );
    for (const b of slots.slice(0, i))
      assert.ok(Math.hypot(p.x - b.x, p.z - b.z) >= p.r + b.r);
  });
  for (let i = 0; i < regions.length; i++) {
    const map = mapFor(i);
    const region = prepareDistrict(regions[i], map, layouts[i], spec);
    const terrain = { height: () => 0.4, water: () => null, limit: 155 };
    roadsFor(region, map, terrain);
    for (const [k, [a, b]] of map.edges.entries()) {
      const path = region.routes[k];
      const point = (j) => [region.sites[j].x, region.sites[j].z];
      assert.deepEqual(path[0], point(a));
      assert.ok(
        Math.hypot(...path.at(-1).map((v, j) => v - point(b)[j])) < 1e-8,
      );
      routes++;
    }
    for (const s of region.sites.slice(1)) {
      fields++;
      const old = region.legacy[s.i];
      const migrated = migratePose(
        { key: region.key, revision: 2, x: old.x, z: old.z, travel: 99 },
        region,
      );
      assert.equal(migrated.revision, 3);
      assert.equal(migrated.travel, 99);
      assert.deepEqual([migrated.x, migrated.z], [s.x, s.z]);
      for (const c of s.land.cells) {
        const [x, z] = toField(s, ...toWorld(s, c.x, c.z));
        assert.ok(Math.hypot(x - c.x, z - c.z) < 1e-10);
        cells++;
      }
    }
  }
  assert.deepEqual([fields, cells, routes], [120, 7320, 204]);
  assert.deepEqual(engine.n.campaign.getState(), before);
});

test("camera and collision sample the rendered triangles and distinguish bridge decks", () => {
  const geo = new T.PlaneGeometry(116, 116, 2, 2).rotateX(-Math.PI / 2);
  geo.setAttribute(
    "color",
    new T.Float32BufferAttribute(Array(27).fill(0.3), 3),
  );
  geo.attributes.position.setY(4, 58);
  const t = surveyMesh(
    geo,
    [],
    { unit: 58, span: 116, reach: 9.9 },
    new T.MeshBasicMaterial(),
  );
  assert.equal(t.triangles, 8);
  assert.equal(t.height(-0.25, -0.25), triangle(0, 0, 0, 1, 0.75, 0.75));
  assert.equal(t.height(0.25, 0.25), 0.5);
  const wet = waterways(
    [new T.Mesh(new T.PlaneGeometry(58, 58).rotateX(-Math.PI / 2))],
    58,
  );
  assert.equal(wet.water(0.8, 0.8), null);
  const r = roadsFor(
    { sites: [] },
    { edges: [] },
    {
      ...t,
      water: wet.water,
      limit: 1,
      deck: (x, z) => (Math.abs(x) < 0.1 ? 1.2 : null),
    },
  );
  assert.ok(r.blocked(0.3, 0.4));
  assert.ok(!r.blocked(0, 0.4));
  assert.equal(r.floor(0, 0.4), 1.2);
  assert.ok(r.blocked(2, 0));
});
