import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { openGame } from "../imperium/campaign.mjs";
import {
  startAt,
  patchAt,
  project,
  local,
  ground,
  sampleHeight,
} from "../imperium/riding.mjs";
const root = new URL("../imperium/", import.meta.url);
const docs = Object.fromEntries(
  readdirSync(root)
    .filter((n) => n.endsWith(".nexus"))
    .map((n) => [n.split(".")[0], JSON.parse(readFileSync(new URL(n, root)))]),
);
const begin = async (state) => (await openGame({ ...docs, state })).n.campaign;
test("The scout's route to Tibur follows the same East Ridge without spending a day", async () => {
  const g = await begin(),
    before = g.getState(),
    world = await g.ridingGround();
  const t = world.sites.find((p) => p.i === 1);
  assert.deepEqual(t.land, await g.scout());
  const spawn = startAt(t),
    [a, b] = local(t, spawn.x, spawn.z);
  assert.ok(Math.abs(a) < 1e-10 && Math.abs(b - 5.5) < 1e-10);
  for (const cell of t.land.cells) {
    const [x, z] = project(t, cell.x, cell.z);
    const back = local(t, x, z);
    assert.ok(
      Math.abs(back[0] - cell.x) < 1e-9 && Math.abs(back[1] - cell.z) < 1e-9,
    );
    assert.ok(
      Math.abs(sampleHeight(world, x, z) - t.base + 0.26 - cell.h) < 1e-6,
    );
  }
  assert.deepEqual(g.getState(), before);
  const contact = await g.command({ type: "march" });
  assert.deepEqual(contact.session.battle.battle.land, t.land);
  assert.equal(contact.day, 2);
});
test("Terrain tiles share heights, normals and track edges and retain the same cover on return", async () => {
  const game = await begin(),
    w = await game.ridingGround();
  for (const [x, z] of [
    [1, 2],
    [-1, 0],
    [0, -1],
  ]) {
    const tile = (i, j) => game.rangeTile(patchAt(w, i, j));
    const A = await tile(x, z),
      B = await tile(x + 1, z),
      C = await tile(x, z + 1);
    const a = A.mesh,
      b = B.mesh,
      c = C.mesh,
      n = a.n,
      r = n + 1;
    for (let i = 0; i <= n; i++) {
      for (const [p, j, q, k] of [
        [a, i * r + n, b, i * r],
        [a, n * r + i, c, i],
      ]) {
        assert.equal(p.h[j], q.h[k]);
        assert.equal(p.trail[j], q.trail[k]);
        assert.deepEqual(
          p.normal.slice(j * 3, j * 3 + 3),
          q.normal.slice(k * 3, k * 3 + 3),
        );
      }
    }
    for (const v of A.places) assert.equal(v.y, ground(a, v.x, v.z));
    assert.deepEqual(A, await tile(x, z));
  }
});
test("Each of the 120 authored battlefields retains every surveyed center in riding space", async () => {
  const g = await begin(),
    initial = g.getState();
  let count = 0;
  for (let chapter = 0; chapter < 12; chapter++) {
    const w = await g.ridingGround({ chapter });
    assert.equal(w.sites.length, 11);
    for (const s of w.sites.slice(1))
      for (const c of s.land.cells) {
        const [x, z] = project(s, c.x, c.z);
        assert.ok(
          Math.abs(sampleHeight(w, x, z) - (s.base + c.h - 0.26)) < 1e-6,
          s.name + " " + c.q + " " + c.r,
        );
        count++;
      }
  }
  assert.equal(count, 7320);
  assert.deepEqual(g.getState(), initial);
});
test("Scouting across sector boundaries is continuous, bounded and cannot authorise a war", async () => {
  const { streamDistricts, district, crossings } =
    await import("../imperium/riding.mjs");
  const game = await begin();
  await game.command({ type: "frontier-new", seed: 276 });
  const current = game.getState(),
    w = await game.ridingGround();
  const stream = streamDistricts(game, w);
  const eastern = await game.ridingGround({ x: 1, z: 0 });
  const gate = crossings(w, game.getMap()).find((g) => g.side === "east");
  assert.equal(gate.x, 153);
  assert.equal(district(w, 153.1, gate.z).x, 1);
  const a = await stream.prepare(9, Math.floor(gate.z / 16));
  assert.equal(a.frames.length, 2);
  const ga = (await game.rangeTile(a)).mesh;
  assert.ok(
    Math.abs(ground(ga, gate.x, gate.z) - sampleHeight(a, gate.x, gate.z)) <
      0.01,
  );
  for (let i = -6; i <= 7; i++)
    await stream.prepare(Math.floor((i * 306) / 16), 0);
  assert.ok(stream.regions.size <= 9);
  assert.deepEqual(game.getState(), current);
  await assert.rejects(
    game.command({ type: "frontier-cross", direction: "east" }),
  );
  await game.command({ type: "frontier-works" });
  await game.command({ type: "frontier-pact" });
  await game.command({ type: "frontier-cross", direction: "east" });
  const next = await game.ridingGround();
  for (let x = -150; x <= 150; x += 5) {
    assert.ok(
      Math.abs(sampleHeight(eastern, x + 306, 3) - sampleHeight(next, x, 3)) <
        1e-7,
    );
  }
  assert.equal(next.sites[1].name, eastern.sites[1].name);
});

test("All four frontier roads, slopes and groves survive a change of local origin", async () => {
  const { streamDistricts, crossings } = await import("../imperium/riding.mjs");
  const { neighbors } = await import("../imperium/frontier-map.mjs");
  const g = await begin();
  await g.command({ type: "frontier-new", seed: 276 });
  await g.command({ type: "frontier-works" });
  const treaty = await g.command({ type: "frontier-pact" });
  for (const direction of Object.keys(neighbors)) {
    await g.command({ type: "frontier-resume", state: treaty });
    const a = await g.ridingGround(),
      sa = streamDistricts(g, a);
    const gate = crossings(a, g.getMap()).find((p) => p.side === direction);
    const [i, j] = neighbors[direction],
      dx = 306 * i,
      dz = 261 * j;
    const tx = Math.floor(gate.x / 16),
      tz = Math.floor(gate.z / 16);
    const before = await g.rangeTile(await sa.prepare(tx, tz));
    const next = await g.command({ type: "frontier-cross", direction });
    assert.equal(next.frontier.turn - treaty.frontier.turn, gate.cost);
    const b = await g.ridingGround(),
      sb = streamDistricts(g, b);
    const reverse = crossings(b, g.getMap()).find(
      (p) =>
        p.side !== direction &&
        Math.hypot(gate.x - dx - p.x, gate.z - dz - p.z) < 1e-8,
    );
    assert.equal(reverse.cost, gate.cost);
    const after = await g.rangeTile(
      await sb.prepare(Math.floor(reverse.x / 16), Math.floor(reverse.z / 16)),
    );
    const left = Math.max(before.mesh.x, after.mesh.x + dx),
      right = Math.min(before.mesh.x, after.mesh.x + dx) + 16;
    const top = Math.max(before.mesh.z, after.mesh.z + dz),
      bottom = Math.min(before.mesh.z, after.mesh.z + dz) + 16;
    function grove({ places }, ox, oz) {
      return places
        .filter(
          ({ x, z }) =>
            x + ox >= left &&
            x + ox < right &&
            z + oz >= top &&
            z + oz < bottom,
        )
        .map(({ x, z, y, model, scale, yaw, variant }) => [
          model,
          (x + ox).toFixed(7),
          (z + oz).toFixed(7),
          y.toFixed(7),
          scale,
          yaw,
          variant,
        ])
        .sort();
    }
    const old = grove(before, 0, 0);
    assert.ok(old.length > 0, direction);
    assert.deepEqual(grove(after, dx, dz), old, direction);
    for (let z = top; z < bottom; z++)
      for (let x = left; x < right; x++) {
        assert.ok(
          Math.abs(
            ground(before.mesh, x, z) - ground(after.mesh, x - dx, z - dz),
          ) < 1e-7,
        );
      }
  }
});
