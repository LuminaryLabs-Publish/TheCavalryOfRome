import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createObjectRegistryKit, createEngine } from "../vendor/runtime.mjs";
import {
  artOps,
  height,
  groundContact,
  catalog,
  variantCount,
  variantId,
} from "../imperium/atelier.mjs";
import { tile, reliefGrid } from "../imperium/surfaces.mjs";
import { mapFor, point, encounter } from "../imperium/war.mjs";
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
    assert.equal(Object.keys(models).length, 83);
    for (const model of Object.values(models)) {
      assert.ok(e.n.object.validate(model).valid);
      assert.ok(model.bounds.size.every((n) => Number.isFinite(n) && n > 0));
      assert.equal(model.lifecycle.status, "prepared");
      for (const p of model.parts) {
        assert.ok(
          ["pole", "stone", "box", "spire", "ball", "gable", "taper"].includes(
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
  const fields = ["limestone", "swell", "hammered"].map((f) => tile(f, 128));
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
test("Tibur production library • every family has distinct structures, anchors and LOD-safe major parts", async () => {
  const { objects } = await load("atelier").run({ climate: mapFor(0) });
  const ids = new Set(),
    forms = new Set();
  for (const [base, labels] of Object.entries(catalog)) {
    assert.ok([3, 4].includes(variantCount(base)), base);
    for (let i = 0; i < labels.length; i++) {
      const id = variantId(base, i),
        model = objects[id];
      assert.ok(model, id);
      ids.add(id);
      const structural = model.parts.filter((p) => p.metadata.detail === 0);
      assert.ok(structural.length > 0, id);
      const key = structural
        .map((p) => JSON.stringify([p.kind, p.transform]))
        .sort()
        .join("|");
      assert.ok(!forms.has(key), labels[i]);
      forms.add(key);
      assert.ok(model.bounds.min[1] <= 0.02 && model.bounds.max[1] > 0.06, id);
      assert.deepEqual(model.groundAnchor, [0, 0, 0]);
      for (const p of model.parts) {
        assert.ok(
          p.transform.scale.every((n) => n > 0 && Number.isFinite(n)),
          id,
        );
        assert.ok(
          p.metadata.pivot.length === 3 &&
            p.metadata.pivot.every(Number.isFinite),
          id,
        );
        assert.ok([0, 1, 2].includes(p.metadata.detail));
        assert.ok(
          [
            "metal",
            "paint",
            "cloth",
            "leather",
            "stone",
            "plaster",
            "wood",
            "foliage",
            "skin",
          ].includes(p.metadata.finish),
        );
      }
    }
  }
  assert.equal(ids.size, 83);
  assert.deepEqual(ids, new Set(Object.keys(objects)));
  const flags = Object.values(objects).filter((m) =>
    m.parts.some((p) => p.metadata.rig === "flag"),
  );
  const cuts = flags.map((m) =>
    m.parts
      .filter((p) => p.metadata.rig === "flag" && p.transform.scale[1] > 0.5)
      .map((p) => p.transform.scale[1])
      .join(","),
  );
  assert.equal(new Set(cuts).size, 6);
});
test("mounted and standing rigs, articulated equipment and standards retain their pivots at range", async () => {
  const { objects } = await load("atelier").run({ climate: mapFor(3) });
  for (const [id, m] of Object.entries(objects)) {
    const parts = m.parts.filter((p) => p.metadata.detail === 0);
    const hinges = new Map();
    for (const {
      metadata: { rig, pivot },
    } of parts) {
      if (!rig) continue;
      if (hinges.has(rig))
        assert.deepEqual(pivot, hinges.get(rig), id + " " + rig);
      hinges.set(rig, pivot);
    }
    const require = (...names) =>
      names.forEach((name) =>
        assert.ok(hinges.has(name), id + " needs " + name),
      );
    const feet = (...names) =>
      names.forEach((name) => {
        const contacts = parts.filter(
          (p) =>
            p.metadata.rig === name &&
            Math.abs(p.transform.position[1] - 0.5 * p.transform.scale[1]) <
              1e-8,
        );
        assert.equal(contacts.length, 1, id + " " + name + " ground");
      });
    if (id.includes("heavy")) {
      require("neck", "horse", "tail", "rider", "shield", "weapon", "cape");
      feet("legFL", "legFR", "legBL", "legBR");
      assert.equal(
        m.parts.filter((p) => p.metadata.rig.startsWith("leg")).length,
        20,
        id,
      );
    } else if (id.includes("light") || id.includes("medium")) {
      require("infantry", "weapon", "cape");
      feet("footL", "footR");
    } else if (/^(rome|enemy)/.test(id)) require("pole", "flag");
    else if (id.startsWith("ship")) require("hull", "sail");
    else if (/^(pine|oak|cypress)/.test(id)) require("leaves");
  }
});

test("inland relief preserves a continuous horizon and harbors keep every ship afloat", async () => {
  const scenery = load("scenery"),
    summits = new Map(),
    shores = new Set();
  for (let id = 0; id < 12; id++) {
    const map = mapFor(id),
      { ground: g, placements } = await scenery.run({
        request: { map, battle: null },
      });
    const grid = reliefGrid(g, height, g.segments);
    let coast = "",
      peak = 0;
    for (let i = 1; i < grid.positions.length; i += 3) {
      coast += Math.round(grid.positions[i]*10).toString(36);
      peak = Math.max(peak, grid.positions[i]);
    }
    shores.add(coast);
    summits.set(map.biome, Math.max(peak, summits.get(map.biome) ?? 0));
    for (const { x, z } of map.sites) {
      assert.equal(height(g, x, z), 0.34, map.title);
      assert.ok(Math.abs(groundContact(g, x, z) - 0.34) < 1e-6, map.title);
    }
    assert.ok(placements.some((p) => p.model === "field"),map.title+" agriculture");
    if(map.biome==="coast") assert.ok(placements.some(p=>p.model==="ship"),map.title+" harbor");
    else {
      assert.ok(!placements.some(p=>p.model==="ship"),map.title+" inland");
      for(let x=-16;x<=16;x++)
        assert.ok(height(g,x,-12)>0 && height(g,x,12)>0,map.title+" inland horizon");
    }
    for (const p of placements) {
      const y = groundContact(g, p.x, p.z);
      if (p.model === "ship") {
        assert.equal(p.y, 0);
        assert.ok(y < -0.15);
      } else {
        assert.ok(
          p.y > 0 && Math.abs(p.y - y) < 0.011,
          map.title + " " + p.model,
        );
      }
    }
    const trees = placements.filter((p) =>
      ["pine", "oak", "cypress"].includes(p.model),
    );
    for (const [a, b] of map.edges) {
      const i = map.sites[a],
        j = map.sites[b];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24,
          x = i.x + (j.x - i.x) * t + 0.092 * Math.sin(t * 6.28),
          z = i.z + (j.z - i.z) * t + 0.09 * Math.sin(t * 3.14),
          y = height(g, x, z);
        assert.ok(
          y > 0.18 && Math.abs(groundContact(g, x, z) - y) < 0.035,
          map.title + " grade",
        );
        assert.ok(
          trees.every(
            (p) =>
              (x - p.x) ** 2 + (z - p.z) ** 2 > (0.085 + p.scale * 0.56) ** 2,
          ),
          map.title + " road",
        );
      }
    }
  }
  assert.equal(shores.size, 12);
  assert.equal(summits.size, 6);
  assert.ok(summits.get("alpine") > summits.get("coast") * 2);
});
test("regional encounter scenery stays outside the battlefield except at matching Nexus feature cells", async () => {
  const scenery = load("scenery");
  for (let chapter = 0; chapter < 12; chapter++) {
    const map = mapFor(chapter);
    const { board } = encounter({ chapter, target: 1, roster: [], stance: 0 });
    const features = board.featureCells;
    const { ground: g, placements } = await scenery.run({
      request: { map, battle: { features } },
    });
    assert.equal(g.segments, 112);
    const permits = {
      pine: "wood",
      oak: "wood",
      cypress: "wood",
      rock: "rock",
      villa: "farm",
      bridge: "bridge",
    };
    for (const p of placements) {
      if (Math.hypot(p.x, p.z) > 8.16) {
        assert.ok(Math.abs(groundContact(g, p.x, p.z) - p.y) < 0.01);
        continue;
      }
      assert.equal(p.y, 0.058);
      assert.ok(
        features.some((f) => {
          const [x, z] = point(f);
          return (
            f.type === permits[p.model] && Math.hypot(p.x - x, p.z - z) < 0.8
          );
        }),
      );
    }
  }
});
