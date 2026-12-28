import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createEngine } from "../vendor/runtime.mjs";
import * as T from "../vendor/graphics.mjs";
import { artOps } from "../imperium/atelier.mjs";
import { mapFor } from "../imperium/war.mjs";
import { populate } from "../imperium/battalions.mjs";
import { readTier } from "../imperium/sculpt.mjs";
import { rollingMist } from "../imperium/mist.mjs";
import { shadowControl } from "../imperium/vista.mjs";
const engine = createEngine({ sequence: { operations: artOps } });
const prepare = (name) =>
  engine.n.sequence.prepare(
    JSON.parse(
      readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
    ),
  );
const atelier = prepare("atelier");
const book = {};
for (const tier of ["hero", "play", "far"]) {
  const bytes = gunzipSync(
    readFileSync(
      new URL("../imperium/meshes/" + tier + ".nmb", import.meta.url),
    ),
  );
  book[tier] = readTier(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
}
test("packed Blender triangles address the Nexus palette in every theater", async () => {
  const available = {};
  for (let i = 0; i < 12; i++) {
    const { objects } = await atelier.run({ climate: mapFor(i) });
    for (const tier of ["play", "hero"]) {
      assert.deepEqual(
        [...book[tier].keys()].sort(),
        Object.keys(objects).sort(),
      );
    }
    for (const [id, model] of Object.entries(objects)) {
      const parts = model.parts.map((p) => [
        p.metadata.rig,
        p.metadata.finish,
        p.kind,
      ]);
      if (available[id]) assert.deepEqual(parts, available[id]);
      available[id] = parts;
    }
  }
  assert.equal(book.far.size, 9);
  for (const [tier, records] of Object.entries(book)) {
    for (const [id, { view, n, triangles }] of records) {
      if (tier === "far")
        assert.ok(/^(oak|pine|cypress)/.test(id) && triangles < 200);
      if (tier === "hero")
        assert.ok(triangles > book.play.get(id).triangles, id);
      assert.ok(n > 0 && n <= 65535);
      for (let i = 0; i < n * 11; i += 11) {
        assert.ok(view.getUint8(i + 9) < available[id].length, id);
        const len = Math.hypot(...[6, 7, 8].map((j) => view.getInt8(i + j)));
        assert.ok(len > 125 && len < 129, id + " invalid normal " + len);
        assert.ok(view.getUint8(i + 10) > 0);
      }
      for (let i = n * 11; i < view.byteLength; i += 2)
        assert.ok(view.getUint16(i, true) < n, id);
    }
  }
});
test("the animated paint and its hull share placement and never accumulate drift", async () => {
  const { objects } = await atelier.run({ climate: mapFor(0) });
  const group = new T.Group();
  const items = ["attackerheavy", "oak", "oak", "rome", "ship", "field"].map(
    (model, i) => ({
      model,
      x: i,
      y: 0,
      z: 0,
      scale: 1,
      key: "model-" + i,
      variant: 1,
      actions:
        i === 0 ? [{ at: 50, ms: 800, kind: "strike", x: 1, z: 0.2 }] : [],
    }),
  );
  const army = populate(
    group,
    objects,
    items,
    () => new T.MeshBasicMaterial(),
    { materials: {} },
    { quality: 2, book, pen: T.uniform(1), region: 0 },
  );
  assert.equal(army.count, 5);
  assert.equal(group.children.length, 10);
  assert.equal(group.getObjectByName("hero/oak-1").count, 2);
  army.update(70);
  const mesh = group.getObjectByName("hero/attackerheavy-1");
  const start = mesh.geometry.attributes.position.array.slice();
  army.update(448);
  assert.notDeepEqual(mesh.geometry.attributes.position.array, start);
  for (let i = 0; i < group.children.length; i += 2) {
    const paint = group.children[i],
      outline = group.children[i + 1];
    assert.equal(paint.geometry.index, outline.geometry.index);
    assert.equal(
      paint.geometry.attributes.inkWidth,
      outline.geometry.attributes.inkWidth,
    );
    assert.deepEqual(Object.keys(outline.geometry.attributes).sort(), [
      "inkWidth",
      "normal",
      "position",
    ]);
    assert.notEqual(
      paint.geometry.attributes.normal,
      outline.geometry.attributes.normal,
    );
    assert.equal(paint.instanceMatrix, outline.instanceMatrix);
    assert.equal(
      paint.geometry.attributes.position,
      outline.geometry.attributes.position,
    );
    for (const geo of [paint.geometry, outline.geometry]) {
      for (const attr of Object.values(geo.attributes))
        assert.ok(attr.array.every(Number.isFinite));
    }
  }
  army.update(70);
  assert.deepEqual(mesh.geometry.attributes.position.array, start);
});
test("shadow refresh adapts without switching off, including the final combat pose", () => {
  const rendererMap = {};
  const sun = { autoUpdate: true };
  const shadows = shadowControl(rendererMap, sun);
  shadows.configure(true);
  assert.equal(sun.autoUpdate, false);
  function draw(now, limited, moving, refresh) {
    shadows.frame(now, limited, moving);
    assert.equal(rendererMap.enabled, true);
    assert.equal(sun.needsUpdate, refresh);
    sun.needsUpdate = false;
  }
  draw(0, false, false, true);
  draw(100, false, false, false);
  draw(170, false, false, true);
  draw(340, true, false, false);
  draw(510, true, false, true);
  draw(535, true, true, true);
  draw(560, true, true, true);
  draw(585, true, false, true);
  draw(610, true, false, false);
  draw(755, false, false, true);
  shadows.configure(false);
  shadows.frame(1200, false, true);
  assert.equal(rendererMap.enabled, false);
  assert.equal(sun.needsUpdate, false);
  shadows.configure(true);
  assert.equal(sun.needsUpdate, true);
  draw(1201, true, false, true);
});

test("all nine tree variants cast through adaptive and zoom changes, ink never casts", async () => {
  const { objects } = await atelier.run({ climate: mapFor(0) });
  const items = [...book.far.keys()].map((id, i) => {
    const [model, variant] = id.split("-");
    return { model, variant: Number(variant), x: i, y: 0, z: 0, scale: 1 };
  });
  assert.equal(items.length, 9);
  for (const [quality, tier] of [
    [1, "play"],
    [0, "far"],
    [2, "hero"],
  ]) {
    const group = new T.Group();
    populate(
      group,
      objects,
      items,
      () => new T.MeshBasicMaterial(),
      { materials: {} },
      { quality, book, pen: T.uniform(1), region: 0 },
    );
    const casters = group.children.filter((mesh) => mesh.castShadow);
    assert.equal(group.children.length, 18);
    assert.equal(casters.length, items.length);
    for (const id of book.far.keys()) {
      const model = group.getObjectByName(tier + "/" + id);
      assert.ok(model.castShadow && model.receiveShadow, id);
    }
  }
});
test("corrupt Blender headers and truncated tables fail closed", () => {
  assert.throws(() => readTier(new ArrayBuffer(12)), /version/);
  const bad = new ArrayBuffer(9);
  const v = new DataView(bad);
  v.setUint32(0, 0x43523031);
  v.setUint32(4, 100, true);
  assert.throws(() => readTier(bad), RangeError);
});
test("mist leaves the playable hexes clear across all twelve climates", () => {
  for (let region = 0; region < 12; region++) {
    const parent = new T.Group();
    const update = rollingMist(
      parent,
      { biome: mapFor(region).biome, seed: region, battle: true },
      mapFor(region),
    );
    const [outer, inner] = parent.children;
    for (const limited of [false, true])
      for (const cinema of [true, false]) {
        for (const at of [0, 4_000, 60_000, 3_600_000])
          update(at, cinema, limited);
        assert.equal(inner.visible, cinema);
        if (cinema) continue;
        const { index, attributes, drawRange } = outer.geometry;
        for (
          let j = drawRange.start;
          j < drawRange.start + drawRange.count;
          j++
        ) {
          assert.ok(attributes.position.getZ(index.array[j]) < -8.16);
        }
      }
    outer.material.dispose();
  }
});
