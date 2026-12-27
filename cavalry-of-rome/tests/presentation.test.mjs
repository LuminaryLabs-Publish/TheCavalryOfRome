import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngine } from "../vendor/runtime.mjs";
import * as T from "../vendor/graphics.mjs";
import { mapFor, point } from "../imperium/war.mjs";
import { artOps } from "../imperium/atelier.mjs";
import { climateRig } from "../imperium/surfaces.mjs";
import { identity, populate } from "../imperium/battalions.mjs";
import { stops, inkStudio, weave } from "../imperium/ink.mjs";
import { cues, emitters, effects } from "../imperium/spectacle.mjs";
import { musicScenes, files } from "../imperium/sound.mjs";
const doc = (name) =>
  JSON.parse(
    readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
  );
const e = createEngine({ sequence: { operations: artOps } });
const climate = mapFor(0);
const { rig } = climateRig({ request: { map: climate } });
test("the eight-tone ramp, material metadata and repeatable packed maps agree", () => {
  assert.equal(stops.length, 7);
  assert.ok(stops.every((t, i) => t > 0 && t < 1 && (!i || stops[i - 1] < t)));
  assert.equal(rig.materials.soil.metadata.bands, 8);
  assert.equal(rig.materials.soil.textureResolution.width, 1024);
  assert.deepEqual(rig.materials.metal.metadata.thresholds, stops);
  assert.equal(rig.materials.paint.metadata.heroResolution, 2048);
  const a = weave(1024, 77),
    b = weave(1024, 77);
  assert.deepEqual(a.image.data, b.image.data);
  assert.ok(a.generateMipmaps && a.anisotropy >= 4);
  for (let i = 0; i < 4; i++)
    assert.ok(new Set(a.image.data.filter((v, k) => k % 4 === i)).size > 6);
});
test("catalog batches share finite animated poses with the hull, preserve IDs and keep draw count bounded", async () => {
  const { objects } = await e.n.sequence
    .prepare(doc("atelier"))
    .run({ climate });
  const pieces = Object.keys(objects).map((key, i) => {
    const [model, num] = key.split("-");
    return {
      model,
      variant: Number(num ?? 0),
      key,
      x: i % 10,
      z: Math.floor(i / 10),
      y: 0.01,
      scale: 0.7,
      tier: 2,
    };
  });
  const pen = T.uniform(1.35),
    group = new T.Group();
  const army = populate(group, objects, pieces, inkStudio(), rig, {
    region: 0,
    pen,
    quality: 2,
  });
  assert.equal(army.count, 83);
  assert.ok(group.children.length <= 28);
  const ordinary = group.children.filter((m) => m.castShadow);
  const hull = group.children.filter((m) => !m.castShadow);
  assert.ok(hull.length > 0);
  for (const h of hull) {
    assert.equal(h.material.side, T.BackSide);
    assert.equal(h.material.depthWrite, false);
    assert.ok(ordinary.some((m) => m.instanceMatrix === h.instanceMatrix));
  }
  const before = ordinary.map((m) => m.instanceMatrix.array.slice());
  army.update(731);
  assert.ok(
    ordinary.some((m, i) =>
      m.instanceMatrix.array.some(
        (x, k) => Math.abs(x - before[i][k]) > 0.00001,
      ),
    ),
  );
  for (const m of ordinary)
    assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  const a = { model: "attackerheavy", key: "ala-4", x: 0, z: 0 };
  assert.deepEqual(identity(a, 0), identity({ ...a, x: 3, z: 1 }, 0));
});
test("Tibur movement, charge, counter, rout, rally and missiles are separate presentation events", () => {
  const a = {
      id: "horse",
      type: "heavy",
      q: -1,
      r: -1,
      status: "ready",
      strength: 6,
    },
    b = { ...a, id: "rival", type: "medium", q: -1, r: 2 };
  const start = { units: [a, b] },
    finish = {
      units: [
        { ...a, r: 1 },
        { ...b, status: "routed" },
      ],
      features: [],
    };
  const events = [
    {
      type: "unit-moved",
      unitId: a.id,
      path: [
        { q: -1, r: 0 },
        { q: -1, r: 1 },
      ],
      charge: true,
    },
    { type: "unit-attacked", attackerId: a.id, defenderId: b.id, charge: true },
    { type: "counterattacked", attackerId: b.id, defenderId: a.id },
    { type: "formation-rallied", unitId: a.id },
  ];
  const before = JSON.stringify([start, finish, events]),
    parts = [];
  const play = (fast) =>
    cues(start, finish, events, 10, { fast }, "sun", (...p) => parts.push(p));
  const clips = play(false);
  assert.deepEqual(clips.get(a.id)[0].path, [
    point(a),
    point({ q: -1, r: 0 }),
    point(finish.units[0]),
  ]);
  assert.ok(clips.get(a.id)[1].charge);
  assert.deepEqual(
    clips
      .get(a.id)
      .slice(1)
      .map((x) => x.kind),
    ["strike", "hit", "rally"],
  );
  assert.deepEqual(
    clips.get(b.id).map((x) => x.kind),
    ["hit", "strike", "rout"],
  );
  assert.ok(parts.some((p) => p[0] === "sparks"));
  assert.ok(play(true).get(a.id)[0].ms < clips.get(a.id)[0].ms);
  assert.equal(JSON.stringify([start, finish, events]), before);
  const arrow = [];
  cues(start, start, [events[1]], 10, {}, "rain", (...p) => arrow.push(p));
  assert.ok(arrow.some((x) => x[0] === "trail" && x[5] === "arrow"));
});
test("all simultaneous Nexus effect presets are bounded, age independently and unlock no rewards", async () => {
  const group = new T.Group(),
    settings = { motion: true, detail: true },
    voices = [];
  const pool = await effects(e, doc("effects"), group, settings, {
    play: (k) => voices.push(k),
  });
  assert.equal(Object.keys(emitters).length, 12);
  for (const id in emitters) pool.burst(id, 0, 0.2, 1, 0, id);
  pool.update(145, false);
  assert.ok(pool.count() > 40 && pool.count() <= 512);
  assert.equal(voices.length, 12);
  const all = pool.count();
  pool.update(950, false);
  assert.ok(pool.count() > 0 && pool.count() < all);
  for (let i = 0; i < 90; i++) pool.burst("sparks", 0, 0, 0, 1000);
  pool.update(1100, true);
  assert.equal(pool.count(), 136);
  pool.update(4100, true);
  assert.equal(pool.count(), 0);
  const voicesBefore = voices.length;
  pool.burst("sparks", 0, 0.1, 0, 4100, "impact");
  pool.update(5200, true);
  assert.ok(pool.count() > 0);
  pool.update(5230, true);
  assert.equal(pool.count(), 0);
  assert.equal(voices.length, voicesBefore + 1);
  settings.motion = false;
  pool.burst("sparks", 0, 0, 0, 5250, "clash");
  pool.update(5275, false);
  assert.equal(pool.count(), 0);
  assert.equal(voices.at(-1), "clash");
});
test("the local score and sound bank resolve as distinct shipped files", () => {
  assert.equal(musicScenes.length, 8);
  assert.equal(files.length, 20);
  const data = files.map((id) =>
    readFileSync(new URL("../imperium/sound/" + id + ".mp3", import.meta.url)),
  );
  assert.ok(data.every((b) => b.length > 4000));
  for (let i = 0; i < data.length; i++)
    for (let j = 0; j < i; j++) assert.ok(!data[i].equals(data[j]));
});

import { arrange } from "../imperium/anchors.mjs";
test("province pennants remain disjoint on the twelve fitted maps including Gallia at phone width", () => {
  for (let i = 0; i < 12; i++)
    for (const [w, h] of [
      [320, 510],
      [390, 616],
      [884, 289],
      [1280, 596],
      [1920, 840],
    ]) {
      const m = mapFor(i),
        k = w / Math.max(19.7, (10.65 * w) / h);
      const labels = m.sites.map((p) => ({
        x: w / 2 + p.x * k,
        y: h / 2 + (p.z + 0.89) * 0.77 * k,
        w:
          (w < 580 ? 17 : 28) +
          p.name.length * (w < 580 ? 5.5 : 7.5) +
          (p.i === 10 ? 13 : 0),
        h: w < 580 ? 22 : 27,
      }));
      const reserve = [{ x: w / 2, y: 31, w: 204, h: 43 }];
      const placements = arrange(labels, w, h, reserve);
      for (const [j, [x, y]] of placements.entries()) {
        const item = { ...labels[j], x, y };
        assert.ok(
          x >= item.w / 2 &&
            x <= w - item.w / 2 &&
            y >= item.h / 2 &&
            y <= h - item.h / 2,
        );
        for (const r of reserve)
          assert.ok(
            Math.abs(r.x - x) >= (item.w + r.w) / 2 ||
              Math.abs(r.y - y) >= (item.h + r.h) / 2,
          );
        reserve.push(item);
      }
    }
});
