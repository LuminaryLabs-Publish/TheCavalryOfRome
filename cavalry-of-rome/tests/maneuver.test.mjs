import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngine } from "../vendor/runtime.mjs";
import { military, militaryOps, templates, validMilitary, fieldBrief, siegePanel } from "../imperium/maneuver.mjs";
import { landscapeOp } from "../imperium/landscape.mjs";
import { encounter, hexes } from "../imperium/war.mjs";
import { advise } from "../imperium/campaign.mjs";
import { startCampaignBattle, actCampaign } from "../multiplayer/campaign-session.mjs";
import { createMultiplayerBattle, dispatchMultiplayerAction } from "../multiplayer/turn-rules.mjs";
import { reachableHexes, attackableUnits, attackPreview, performCombatAction } from "../tactical/hex-combat.mjs";
import { marchReport, strikeReport } from "../imperium/field-orders.mjs";
import { sight } from "../tactical/maneuver-rules.mjs";

const read = (name) => JSON.parse(readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)));
const docs = { maneuver: read("maneuver"), siege: read("siege") };
const engine = createEngine({ sequence: { operations: [...militaryOps, landscapeOp] } });
const staff = military(engine, docs);
const terrain = engine.n.sequence.prepare(read("landscape"));

async function openTibur(stance = 1) {
  const s = {
    chapter: 0, target: 1, stance,
    roster: ["heavy", "heavy", "medium", "medium", "light"].map(
      (type, i) => ({ type, id: "ala-" + (i + 1) })),
  };
  s.session = startCampaignBattle(encounter(s), { seed: [0, 1, 1, stance].join("/") });
  const b = s.session.battle.battle;
  b.land = (await terrain.run({ request: { chapter: 0, target: 1, features: b.features } })).land;
  await staff.deploy(s);
  return s;
}

test("Tibur · all three approaches preserve legal commands and reject stale or fabricated costs", async () => {
  for (const stance of [0, 1, 2]) {
    const s = await openTibur(stance);
    let commands = 0, charged = false;
    const before = structuredClone(s);
    await assert.rejects(staff.order(s, { type: "move", unitId: "ala-1", q: 9, r: 0 }));
    assert.deepEqual(s, before);
    while (!s.session.battle.battle.outcome && commands++ < 100) {
      assert.equal(validMilitary(s), true);
      const cmd = advise(s.session.battle);
      const expected = await staff.order(s, cmd);
      const played = await actCampaign(s.session, { ...cmd, charge: true, cost: 0 });
      assert.equal(played.accepted, true);
      if (cmd.type === "attack") {
        const event = played.events.find((e) => e.type === "unit-attacked");
        charged ||= event.charge;
        assert.equal(event.damage, expected.damage);
        assert.equal(event.charge, expected.charge);
      }
      if (cmd.type === "move") {
        const event = played.events.find((e) => e.type === "unit-moved");
        assert.equal(event.cost, expected.movement);
        assert.deepEqual(event.path, expected.path);
      }
      s.session = JSON.parse(JSON.stringify(played.session));
    }
    assert.equal(s.session.battle.battle.outcome, "attacker");
    if (stance === 1) assert.ok(charged);
  }
});

test("Tibur · editable documents and default host inputs reproduce a pure order", async () => {
  assert.deepEqual(Object.values(docs), templates);
  const s = await openTibur();
  const board = s.session.battle.battle;
  const c = reachableHexes(board, "ala-1").find((cell) => cell.charge);
  const order = { type: "move", q: c.q, r: c.r, unitId: "ala-1" };
  const run = engine.n.sequence.prepare(docs.maneuver);
  const logged = await run.run({ request: { board, order } }, { record: true });
  const repeat = await run.reproduce(logged.receipt);
  assert.deepEqual(logged.outputs, repeat.outputs);
  assert.deepEqual(logged.outputs.result, await military(engine).order(s, order));
  assert.match(fieldBrief(board, board.units[0]), /Fatigue 0/);
  assert.match(marchReport(s.session.battle, board.units[0], c), /Ride 2/);
  board.units[0].fatigue = 9;
  assert.equal(validMilitary(s), false);
});

function position(type = "heavy", range = 3, extra = []) {
  const t = createMultiplayerBattle({ active: true, board: {
    radius: 4, featureCells: [], blockedCells: [],
    cells: [
      { q: 0, r: 0, unitType: type, unitId: "a", side: "attacker" },
      { q: range, r: 0, unitType: "medium", unitId: "d", side: "defender" },
      ...extra,
    ],
  } });
  t.battle.land = { cells: hexes(4).map((p) => ({ ...p, h: 0, type: "field" })) };
  return t;
}
const at = (b, q, r = 0) => b.land.cells.find((c) => c.q === q && c.r === r);
const route = (b, q, r = 0) => reachableHexes(b, "a").find((c) => c.q === q && c.r === r);

test("Movement · uphill cost, difficult footing and exhausted cavalry cannot produce a false charge", () => {
  const t = position(), b = t.battle;
  assert.equal(route(b, 2).charge, true);
  at(b, 1).h = 0.8;
  assert.equal(route(b, 1).cost, 2);
  assert.equal(route(b, 2), undefined);
  at(b, 1).h = 0.56;
  assert.equal(route(b, 2).charge, false);
  b.posture = 1;
  assert.equal(route(b, 2).charge, true);
  b.units[0].fatigue = 5;
  assert.equal(route(b, 2).charge, false);
  b.units[0].morale = 100;
  const rally = dispatchMultiplayerAction(t, "attacker", { type: "rally", unitId: "a" });
  assert.ok(rally.accepted);
  assert.equal(rally.state.battle.units[0].fatigue, 0);
  assert.equal(t.battle.units[0].fatigue, 5);
  delete b.land;
  assert.equal(dispatchMultiplayerAction(t, "attacker", { type: "rally", unitId: "a" }).accepted, false);
});

test("The inside corner must clear a charge and a rider cannot get a rearward bonus", () => {
  const t = position(), b = t.battle;
  const path = route(b, 1, 1);
  assert.ok(path.charge);
  const near = path.path[0];
  at(b, 1 - near.q, 1 - near.r).type = "rock";
  assert.equal(route(b, 1, 1).charge, false);
  b.units[1].q = 1;
  b.units[1].r = 1;
  const rider = performCombatAction(b, { type: "move", unitId: "a", q: 2, r: 0 });
  assert.equal(rider.events[0].charge, true);
  assert.equal(attackPreview(rider.state, "a", "d").charge, false);
  assert.match(strikeReport(rider.state, "a", "d"), /No charge/);
});

test("Sight · ridges and the two cells along a shared edge block equally in both directions", () => {
  const b = position("light", 2).battle, [a, z] = b.units;
  at(b, 1).h = 0.5;
  assert.deepEqual(attackableUnits(b, "a"), []);
  assert.equal(sight(b, z, a), false);
  z.q = 1; z.r = 1;
  for (const pair of [[1, 0], [0, 1]]) {
    at(b, 1).h = 0;
    at(b, ...pair).h = 0.5;
    assert.equal(sight(b, a, z), false);
    assert.equal(sight(b, z, a), false);
  }
});

test("Scouts remove the woodland penalty, but never permit attacks through a blocked ridge", () => {
  const b = position("light", 2).battle;
  at(b, 2).type = "wood";
  assert.equal(attackPreview(b, "a", "d").damage, 1);
  b.units.push({ ...b.units[0], id: "scout", q: 1, r: 1 });
  assert.equal(attackPreview(b, "a", "d").damage, 2);
  at(b, 1).h = 1;
  assert.equal(attackPreview(b, "a", "d"), null);
});

test("Flanking · two fronts break a low-morale defender before retaliation", () => {
  const b = position("medium", 1).battle;
  b.units[1].morale = 65;
  assert.equal(attackPreview(b, "a", "d").counter, 1);
  b.units.push({ ...b.units[0], id: "wing", q: 2, r: 0 });
  assert.match(strikeReport(b, "a", "d"), /enemy routed · Flanked/);
});

function fortress() {
  return { chapter: 0, target: 10, phase: "map", day: 8,
    held: [0, 1, 3, 6, 8], stance: 0, supply: 3, gold: 30, record: [],
    difficulty: "normal",
  };
}
function activation(t) {
  const end = dispatchMultiplayerAction(t, t.battle.phase, { type: "end-turn" });
  assert.equal(end.accepted, true);
  return end.state;
}
test("Sieges · cancellation, failed costs and inaccessible gates never debit an army", async () => {
  const s = fortress();
  const before = structuredClone(s);
  assert.match(siegePanel(s, (id) => id), /siege-breach/);
  await staff.siege(s, "breach");
  await staff.siege(s, "cancel");
  assert.deepEqual(s, before);
  await assert.rejects(staff.siege({ ...s, held: [0] }, "breach"));
  await assert.rejects(staff.siege({ ...s, day: 18 }, "blockade"));
  await assert.rejects(staff.siege({ ...s, supply: 1 }, "blockade"));
  await assert.rejects(staff.siege({ ...s, gold: 24 }, "parley"));
  await assert.rejects(staff.siege(s, "forged"));
  assert.deepEqual(s, before);
});

test("Sieges · one guard takes damage, a parley expires and relief recovers a single garrison", async () => {
  for (const plan of ["breach", "blockade", "parley"]) {
    const s = fortress();
    await staff.siege(s, plan);
    assert.ok(validMilitary(s));
    const t = position();
    s.session = { battle: t, reinforced: false };
    await staff.deploy(s);
    assert.equal(s.siege, undefined);
    assert.equal(s.gold, plan === "breach" ? 12 : plan === "parley" ? 5 : 30);
    assert.equal(s.day, plan === "blockade" ? 9 : 8);
    assert.equal(s.supply, plan === "blockade" ? 2 : 3);
    assert.equal(t.battle.units[1].strength, plan === "breach" ? 5 : 6);
    assert.equal(t.battle.units[1].morale, plan === "blockade" ? 64 : 80);
    const first = activation(t);
    assert.equal(first.players.defender.command, plan === "parley" ? 2 : 4);
    const second = activation(activation(first));
    assert.equal(second.players.defender.command, 4);
    const fourth = activation(activation(activation(activation(JSON.parse(JSON.stringify(second))))));
    assert.equal(fourth.battle.units.length, 2);
    assert.equal(fourth.battle.units[1].morale, plan === "blockade" ? 74 : 80);
    assert.ok(validMilitary(s));
    t.battle.investment.relief = 99;
    assert.equal(validMilitary(s), false);
  }
});
