import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  openGame,
  validate,
  writeSave,
  readSave,
} from "../imperium/campaign.mjs";
import {
  dispatchOp,
  dispatchRequest,
  officerOf,
  settleStaff,
  workAt,
  titleOf,
  validStaff,
  recordFeats,
} from "../imperium/eagles.mjs";
import { mapFor, point } from "../imperium/war.mjs";
import { fieldSurvey } from "../imperium/recon.mjs";
import { bastion, ranksOnField, reserves } from "../imperium/cohorts.mjs";
import { Group } from "../vendor/graphics.mjs";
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
    "roam",
    "range",
    "eagles",
  ].map((k) => [
    k,
    JSON.parse(
      readFileSync(new URL("../imperium/" + k + ".nexus", import.meta.url)),
    ),
  ]),
);
const game = async (state) => (await openGame({ ...docs, state })).n.campaign;
const checkpoint = (s) => JSON.parse(JSON.stringify(s));
const board = (s) => s.session.battle.battle;
const ally = (s) => board(s).units.filter((u) => u.side === "attacker");
test("Tibur has a stable dispatch and all 120 targets have a theater, order and counter", async () => {
  const c = await game(),
    book = docs.eagles.steps[0].bind.book.value,
    keys = new Set();
  assert.equal((await c.dispatch()).name, "Tibur");
  for (let j = 0; j < 12; j++) {
    const map = mapFor(j),
      goals = new Set(),
      marks = new Set();
    for (let i = 1; i <= 10; i++) {
      const { order } = dispatchOp.execute({
        request: dispatchRequest(map, i),
        book,
      });
      assert.equal(order.name, map.names[i]);
      assert.ok(order.counter && order.terrain && order.text && order.landmark);
      keys.add(order.key);
      goals.add(order.goal);
      marks.add(order.landmark);
    }
    assert.equal(goals.size, 10);
    assert.equal(marks.size, 10);
  }
  assert.equal(keys.size, 120);
});
test("Scouting is free, local and predicts exactly the opposing deployment after reload", async () => {
  const c = await game(),
    s = c.getState();
  assert.equal((await c.scout()).garrison, undefined);
  for (const a of [
    { type: "approach", lane: 1 },
    { type: "survey", site: 2, range: 0 },
    { type: "survey", site: 1, range: 7 },
  ]) {
    await assert.rejects(c.command(a));
    assert.deepEqual(c.getState(), s);
  }
  await c.command({ type: "survey", site: 1, range: 3 });
  const forecast = await c.scout();
  assert.match(fieldSurvey(forecast), /Cavalry/);
  const planned = await c.command({ type: "approach", lane: 1 });
  assert.equal(planned.day, s.day);
  assert.equal(planned.supply, s.supply);
  const resume = await game(checkpoint(planned));
  const battle = await resume.command({ type: "march" });
  assert.equal(battle.session.wing, 1);
  assert.equal(battle.staff.focus, 0);
  const sorted = ally(battle).sort((a, b) => point(a)[0] - point(b)[0]);
  assert.equal(sorted[0].type, "heavy");
  assert.deepEqual(
    board(battle)
      .units.filter((u) => u.side === "defender")
      .map(({ q, r, type }) => ({ q, r, type })),
    forecast.garrison,
  );
  assert.equal(board(battle).land.garrison, undefined);
  assert.deepEqual(
    (await game(checkpoint(battle))).getState(),
    checkpoint(battle),
  );
});
test("Writ, commander reaction, award and outcome survive ordinary Delegate orders", async () => {
  const c = await game();
  await c.command({ type: "recruit", rank: "heavy" });
  await c.command({ type: "formation", i: 1 });
  await c.command({ type: "pledge" });
  let s = await c.command({ type: "march" });
  let turns = 0,
    charged = false;
  while (s.phase === "battle" && turns++ < 140) {
    assert.equal(s.session.writ, true);
    s = await c.command({ type: "delegate" });
    charged ||= (s.session?.battle.events ?? s.report.events).some(
      (e) =>
        e.type === "unit-attacked" &&
        e.charge &&
        e.side === "attacker" &&
        e.damage > 0,
    );
  }
  assert.equal(s.phase, "report");
  assert.equal(s.report.win, true);
  assert.equal(!!s.report.citation, charged);
  assert.equal(!!s.staff.distinctions, !!s.report.citation);
  const after = await c.command({ type: "ack" });
  assert.deepEqual(after.held, [0, 1]);
  assert.deepEqual((await game(checkpoint(after))).getState(), after);
});
test("Reserve is charged once, survives reload and leaves the unit's order flags intact", async () => {
  const c = await game();
  const s = await c.command({ type: "march" });
  const u = ally(s)[0];
  u.strength = 3;
  u.fatigue = 2;
  u.morale = 55;
  const a = { type: "reinforce", id: u.id };
  await assert.rejects((await game(s)).command(a));
  board(s).turn = 2;
  const next = await (await game(s)).command(a);
  assert.equal(next.supply, s.supply - 1);
  assert.equal(
    next.session.battle.players.attacker.command,
    s.session.battle.players.attacker.command - 1,
  );
  assert.equal(ally(next)[0].strength, 5);
  assert.equal(ally(next)[0].fatigue, 0);
  assert.equal(ally(next)[0].acted, u.acted);
  await assert.rejects((await game(checkpoint(next))).command(a));
});
test("A paid granary increases food and keeps the provincial books balanced", async () => {
  const c = await game(),
    twin = await game();
  await assert.rejects(c.command({ type: "build", i: 1, kind: 1 }));
  const built = await c.command({ type: "build", i: 0, kind: 1 });
  assert.equal(built.gold, 66);
  assert.equal(workAt(built, 0), 1);
  await assert.rejects(c.command({ type: "build", i: 0, kind: 3 }));
  const dawn = await c.command({ type: "rest" }),
    base = await twin.command({ type: "rest" });
  assert.equal(dawn.realm.sites[0].stock, base.realm.sites[0].stock + 1);
  validate(dawn);
  const forged = checkpoint(dawn);
  forged.staff.works[2] = 2;
  assert.throws(() => validate(forged));
});
test("Watch and infirmary work only for the province that commissions them", async () => {
  for (const kind of [2, 3]) {
    const s = (await game()).getState();
    s.roster[0].hp = 1;
    const c = await game(s);
    await c.command({ type: "build", i: 0, kind });
    const after = await c.command({ type: "rest" });
    assert.equal(after.roster[0].hp, kind === 3 ? 4 : 3);
    if (kind === 2) assert.ok(after.realm.sites[0].patrolUntil > after.day);
  }
});
test("Veterans must qualify and the appointment follows a surviving standard", async () => {
  const c = await game(),
    s = c.getState(),
    unit = s.roster.find((u) => u.type === "heavy");
  const appoint = { type: "appoint", id: unit.id };
  await assert.rejects(c.command(appoint));
  unit.wins = 8;
  const p = await game(s),
    appointed = await p.command(appoint);
  assert.equal(officerOf(appointed).id, unit.id);
  assert.equal(titleOf(appointed, unit), "Primus pilus");
  const battle = await p.command({ type: "march" });
  assert.equal(battle.session.battle.players.attacker.momentum, 1);
  const lost = checkpoint(appointed);
  lost.roster = lost.roster.filter((u) => u.id !== unit.id);
  assert.equal(validStaff(lost), false);
});
test("Only routed defenders can be exchanged or released, and no prisoner can be spent twice", async () => {
  const s = (await game()).getState();
  s.roster[1].hp = 3;
  s.report = { win: true };
  settleStaff(
    s,
    {
      units: ["destroyed", "routed", "routed"].map((status) => ({
        status,
        side: "defender",
      })),
    },
    false,
  );
  assert.equal(s.staff.captives, 2);
  s.report = null;
  const c = await game(s);
  const pay = await c.command({ type: "exchange", choice: "exchange" });
  assert.equal(pay.roster[1].hp, 4);
  const free = await c.command({ type: "exchange", choice: "release" });
  assert.equal(free.morale, s.morale + 6);
  await assert.rejects(c.command({ type: "exchange", choice: "release" }));
});
test("Field feats use Roman actions and terrain rather than enemy attacks", () => {
  const session = {
    writ: true,
    battle: {
      battle: {
        units: [
          { id: "a", q: 0, r: 0 },
          { id: "d", q: 1, r: 0 },
        ],
        land: {
          cells: [
            { q: 0, r: 0, h: 2 },
            { q: 1, r: 0, h: 1 },
          ],
        },
      },
    },
  };
  const attack = {
    type: "unit-attacked",
    attackerId: "a",
    defenderId: "d",
    damage: 3,
  };
  recordFeats(session, [{ ...attack, side: "defender" }]);
  assert.equal(session.impact, undefined);
  recordFeats(session, [
    { ...attack, side: "attacker" },
    { type: "doctrine-played", side: "attacker" },
  ]);
  assert.ok(session.crest && session.doctrine && session.impact);
});
test("Damaged staff checkpoint falls back to an untouched Part 1 story", async () => {
  const c = await game(),
    old = c.getState(),
    m = new Map(),
    storage = { getItem: (k) => m.get(k), setItem: (k, v) => m.set(k, v) };
  assert.equal(old.staff, undefined);
  assert.ok(writeSave(storage, old));
  const now = await c.command({ type: "pledge" });
  assert.ok(writeSave(storage, now));
  now.staff.sights = 4096;
  m.set("rome.1", JSON.stringify(now));
  assert.deepEqual(readSave(storage), { state: old, backup: true });
});
test("Frontier revisits restore local construction without copying it to the next war", async () => {
  let c = await game(),
    s = await c.command({ type: "frontier-new", seed: 9271 });
  await c.command({ type: "frontier-ready" });
  s = await c.command({ type: "build", i: 0, kind: 2 });
  for (const direction of ["east", "south", "west", "north"]) {
    while (!s.frontier.outcome) s = await c.command({ type: "rest" });
    c = await game(checkpoint(s));
    s = await c.command({ type: "frontier-cross", direction });
    assert.equal(workAt(s, 0), direction === "north" ? 2 : 0);
    s = await c.command({ type: "frontier-ready" });
  }
});
test("Troop strength scales the visible ranks, both detail levels keep all formations and gates stay finite", async () => {
  const c = await game(),
    s = await c.command({ type: "march" }),
    b = board(s),
    profile = await c.dispatch();
  const ground = () => 0;
  for (const low of [true, false]) {
    const group = new Group(),
      clips = new Map();
    const whole = ranksOnField(group, b, clips, ground, profile, low);
    whole.update(0);
    assert.equal(group.children.length, b.units.length);
    const wounded = checkpoint(b);
    wounded.units[0].strength = 1;
    const reduced = ranksOnField(group, wounded, clips, ground, profile, low);
    reduced.update(0);
    assert.ok(reduced.count() < whole.count());
    assert.ok(reserves(group, b, ground, profile, low) >= 260);
    for (const plan of ["breach", "parley", "blockade"])
      bastion(group, { investment: { plan } }, ground, profile);
    for (const mesh of group.children) {
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
});

test("World detail follows the camera and restores each visible prop with its color", async () => {
  const { visibleBatches } = await import("../imperium/valley-batches.mjs");
  const {
    InstancedMesh,
    BoxGeometry,
    MeshBasicMaterial,
    Color,
    Matrix4,
    PerspectiveCamera,
  } = await import("../vendor/graphics.mjs");
  const root = new Group(),
    layer = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 64);
  root.add(layer);
  root.scale.setScalar(0.5);
  const m = new Matrix4(),
    tint = new Color();
  for (let i = 0; i < 64; i++) {
    const left = i % 2 === 0;
    layer.setMatrixAt(i, m.makeTranslation(left ? -65 : 65, 0, -20 - i / 10));
    layer.setColorAt(i, tint.setHex(left ? 0xff0000 : 0x00ff00));
  }
  const camera = new PerspectiveCamera(45, 1, 0.03, 300),
    show = visibleBatches([root]);
  for (const direction of [-1, 0, 1, -1]) {
    camera.position.set(32.5 * direction, 0, 0);
    show(camera);
    assert.equal(layer.count, direction ? 32 : 0);
    for (let i = 0; i < layer.count; i++) {
      layer.getMatrixAt(i, m);
      layer.getColorAt(i, tint);
      assert.equal(m.elements[12], 65 * direction);
      assert.equal(tint.getHex(), direction < 0 ? 0xff0000 : 0x00ff00);
    }
    const version = layer.instanceMatrix.version;
    show(camera);
    assert.equal(layer.instanceMatrix.version, version);
  }
  layer.dispose();
  layer.geometry.dispose();
  layer.material.dispose();
});
