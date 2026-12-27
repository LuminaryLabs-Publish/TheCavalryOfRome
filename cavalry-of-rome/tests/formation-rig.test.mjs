import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as T from "../vendor/graphics.mjs";
import { foundry } from "../imperium/model-troops.mjs";
import { library } from "../imperium/surfaces.mjs";
import { bindSoldier } from "../imperium/formation-rig.mjs";
import { populate } from "../imperium/battalions.mjs";
import { readTier } from "../imperium/sculpt.mjs";

const { objects } = library({ towns: {}, armies: foundry(), wilds: {} });
const sample = (point, joint) => point.clone().applyMatrix4(joint.local);
const joined = (point, a, b) =>
  assert.ok(
    sample(point, a).distanceTo(sample(point, b)) < 1e-8,
    a.name + " detached from " + b.name,
  );

test("all 24 soldiers keep feet, head, weapon, shield and both reins attached across stride and strike", () => {
  assert.equal(Object.keys(objects).length, 24);
  for (const [id, { parts }] of Object.entries(objects)) {
    const gallop = id.includes("heavy"),
      joints = new Map();
    const actor = {
      gallop,
      joints,
      phase: 0,
      rally: 0,
      windup: 0,
      hit: 0,
      brace: 0,
    };
    const binding = bindSoldier(actor, id, parts);
    assert.equal(binding.size, parts.length);
    const torso = joints.get(gallop ? "rider" : "infantry"),
      body = joints.get("horse") ?? torso;
    const legs = [...joints.keys()]
      .filter((x) => x.endsWith("/toe"))
      .map((x) => x.slice(0, -4));
    assert.equal(legs.length, gallop ? 4 : 2);
    const peaks = new Set();
    for (const running of [true, false]) {
      let supports = 0;
      for (let i = 0; i < 100; i++) {
        const t = i / 100;
        actor.speed = running ? 1 : 0;
        actor.travel = t * (gallop ? 2.04 : 0.97);
        actor.strike = running ? 0 : Math.sin(Math.PI * t);
        actor.articulate(t * 2);
        for (const name of ["head", "weapon", "shield", "cape"]) {
          const j = joints.get(name);
          if (j) joined(j.pivot, j, torso);
        }
        const grip = joints.get("grip");
        joined(grip.pivot, grip, joints.get("weapon"));
        if (gallop)
          for (const s of [-1, 1]) {
            const rein = joints.get("rein" + s);
            joined(
              new T.Vector3(s * 0.169, 1.391, 0.844),
              rein,
              joints.get("neck"),
            );
            joined(new T.Vector3(s * 0.23, 1.264, 0.164), rein, torso);
            assert.ok(rein.normal.elements.every(Number.isFinite));
          }
        let low = Infinity;
        for (const name of legs) {
          const upper = joints.get(name),
            lower = joints.get(name + "/shin"),
            toe = joints.get(name + "/toe");
          joined(upper.pivot, upper, body);
          joined(lower.pivot, upper, lower);
          joined(toe.pivot, lower, toe);
          const foot = sample(toe.pivot.clone().setY(0), toe);
          assert.ok(foot.y >= -1e-8, id + " under ground");
          low = Math.min(low, foot.y);
          if (running && foot.y > (gallop ? 0.18 : 0.1)) peaks.add(name);
        }
        if (low < 0.002) supports++;
      }
      assert.ok(
        supports >= (running ? (gallop ? 85 : 60) : 98),
        id + " contact frames " + supports,
      );
    }
    assert.equal(peaks.size, legs.length);
  }
});

test("Blender riders round a turn continuously, hit on cue and return to identical rest geometry at both resolutions", () => {
  const book = { far: new Map() };
  for (const tier of ["play", "hero"]) {
    const bytes = gunzipSync(
      readFileSync(
        new URL("../imperium/meshes/" + tier + ".nmb", import.meta.url),
      ),
    );
    book[tier] = readTier(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    );
  }
  for (const quality of [1, 2]) {
    const group = new T.Group(),
      model = "attackerheavy";
    const rider = {
      model,
      scale: 0.62,
      x: 1,
      y: 0.19,
      z: 1,
      variant: 1,
      actions: [
        {
          at: 0,
          ms: 500,
          path: [
            [0, 0],
            [0, 1],
            [1, 1],
          ],
        },
        { at: 500, ms: 500, kind: "strike", x: 1, z: 0, charge: true },
      ],
    };
    const idle = { model, scale: 0.62, x: 2, y: 0.19, z: 1, variant: 0 };
    const actors = populate(
      group,
      objects,
      [rider, idle, { ...idle, x: 3 }],
      () => new T.MeshBasicMaterial(),
      { materials: {} },
      { quality, book, region: 0, pen: T.uniform(1) },
    );
    const [paint, hull, waiting] = group.children;
    assert.equal(group.children.length, 4);
    assert.equal(waiting.count, 2);
    assert.equal(
      paint.geometry.attributes.position,
      hull.geometry.attributes.position,
    );
    const initial = waiting.instanceMatrix.version;
    actors.update(249);
    const left = paint.instanceMatrix.array.slice();
    actors.update(251);
    assert.ok(
      paint.instanceMatrix.array.every((x, i) => Math.abs(x - left[i]) < 0.05),
    );
    actors.update(730);
    const strike = paint.geometry.attributes.position.array.slice();
    assert.ok(Math.abs(paint.instanceMatrix.array[12] - 1.52) < 1e-6);
    actors.update(1200);
    assert.equal(paint.instanceMatrix.array[12], 1);
    assert.notDeepEqual(paint.geometry.attributes.position.array, strike);
    actors.update(730);
    assert.deepEqual(paint.geometry.attributes.position.array, strike);
    assert.equal(waiting.instanceMatrix.version, initial);
  }
});
