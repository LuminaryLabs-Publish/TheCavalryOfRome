import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createObjectRegistryKit, createEngine } from "../vendor/runtime.mjs";
import { artOps, height } from "../imperium/atelier.mjs";
import { tile, reliefGrid } from "../imperium/surfaces.mjs";
import { mapFor } from "../imperium/war.mjs";
const e = createEngine({ sequence: { operations: artOps } });
e.installKit(createObjectRegistryKit());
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
      { objects } = await atelier.run({ climate: map });
    e.n.object.loadSnapshot({ objects });
    const models = e.n.object.getSnapshot().objects;
    assert.equal(Object.keys(models).length, 23);
    for (const model of Object.values(models)) {
      assert.ok(e.n.object.validate(model).valid);
      assert.ok(model.bounds.size.every((n) => Number.isFinite(n) && n > 0));
      assert.equal(model.lifecycle.status, "prepared");
      for (const p of model.parts) {
        assert.ok(
          ["pole", "stone", "box", "spire", "ball"].includes(
            p.geometry.descriptorId,
          ),
        );
        assert.ok(["metal", "paint"].includes(p.material.descriptorId));
        assert.ok(Math.abs(Math.hypot(...p.transform.rotation) - 1) < 1e-6);
      }
    }
    const { placements, ground } = await scenery.run({
      request: { map, battle: null },
    });
    for (let p of placements)
      assert.ok(models[p.model]?.parts.length && Number.isFinite(p.y), p.model);
    for (let p of map.sites)
      assert.ok(height(ground, p.x, p.z) > 0, map.title + " " + p.name);
    for (let rank of ["light", "medium", "heavy"])
      assert.ok(models["attacker" + rank].parts.length > 20);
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
test("the object registry rejects mutated miniature transforms before presentation", async () => {
  const { objects } = await load("atelier").run({ climate: mapFor(0) });
  const broken = structuredClone(objects);
  broken.city.parts[0].transform.position[1] = 9000;
  assert.throws(
    () => e.n.object.loadSnapshot({ objects: broken }),
    /contentHash/,
  );
  e.n.object.loadSnapshot({ objects });
  assert.deepEqual(e.n.object.get("city"), objects.city);
});
test("Nexus relief positions, UVs and sky rigs cover twelve strategic and tactical scenes", async () => {
  const scenery = load("scenery");
  const skies = new Set();
  for (let id = 0; id < 12; id++)
    for (const battle of [null, { features: [] }]) {
      const { ground, rig } = await scenery.run({
        request: { map: mapFor(id), battle },
      });
      const grid = reliefGrid(ground, height, 24);
      assert.equal(grid.positions.length, 25 * 25 * 3);
      assert.equal(grid.indices.length, 24 * 24 * 6);
      assert.equal(grid.uv.length, 25 * 25 * 2);
      assert.ok(grid.uv.every((v) => v >= 0 && v <= 1));
      assert.ok(grid.positions.every(Number.isFinite));
      assert.deepEqual(
        rig.lights.map((l) => l.id),
        ["sun", "sky", "rim"],
      );
      assert.ok(rig.lights[0].castsShadow);
      skies.add(rig.lights[0].color);
      assert.ok(rig.materials.metal.metalness > rig.materials.paint.metalness);
      assert.equal(rig.materials.sea.textures.normal.assetId, "swell-n");
    }
  assert.equal(skies.size, 3);
});
test("normal maps have unit normals and distinct roughness fields", () => {
  const fields = ["limestone", "swell", "hammered"].map((f) => tile(f));
  for (const { normal, roughness } of fields) {
    assert.equal(normal.length, 128 * 128 * 4);
    for (let i = 0; i < normal.length; i += 4) {
      const length = Math.hypot(
        normal[i] - 128,
        normal[i + 1] - 128,
        normal[i + 2] - 128,
      );
      assert.ok(Math.abs(length - 127) < 2 && normal[i + 2] > 128);
      assert.ok(roughness[i + 1] >= 130);
    }
  }
  assert.notDeepEqual(fields[0].roughness, fields[2].roughness);
  assert.notDeepEqual(fields[0].normal, fields[1].normal);
});
