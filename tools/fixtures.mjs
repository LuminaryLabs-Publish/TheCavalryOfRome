// Build browser checkpoints using only the installed campaign and storage APIs.
// node tools/fixtures.mjs > /tmp/cavalry.json   (add --tibur for a quick run)
// In a fresh browser context install JSON.stringify(entry.state) under rome.1
// before first load. Continue, then click each selector in entry.click in order.
// Never seed the same context again on reload. This lets the game test its own save.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advise,
  openGame,
  readSave,
  writeSave,
} from "../cavalry-of-rome/imperium/campaign.mjs";
import { route } from "../cavalry-of-rome/imperium/war.mjs";
import { attackPreview } from "../cavalry-of-rome/tactical/hex-combat.mjs";

const fixtures = {};
const load = (name) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../cavalry-of-rome/imperium/" + name + ".nexus",
        import.meta.url,
      ),
    ),
  );
const docs = Object.fromEntries(["field","theater","landscape","routes","settlement","maneuver","siege","aftermath","frontier","eagles"].map(k=>[k,load(k)]));
const start = async (state) => (await openGame({ ...docs, state })).n.campaign;
const button = (name) => '[data-ui="' + name + '"]';
const pick = (name) => '[data-pick="' + name + '"]';
const select = (id) => pick("unit:" + id);
const hit = (order) => [select(order.unitId), select(order.targetUnitId)];

function capture(name, source, click = []) {
  assert.ok(!fixtures[name], "Duplicate fixture: " + name);
  const data = new Map();
  const storage = {
    setItem: (k, v) => data.set(k, v),
    getItem: (k) => data.get(k),
  };
  assert.ok(writeSave(storage, source), "Invalid state: " + name);
  const { state, backup } = readSave(storage);
  assert.equal(backup, false);
  assert.deepEqual(state, JSON.parse(JSON.stringify(source)));
  fixtures[name] = { state, click };
}

// Test the actual click path again with a reloaded campaign. Some battles
// end on a defender's counterattack, so Delegate is the safe fallback.
async function lastAction(name, prior, report) {
  assert.ok(report.report.win);
  const order = advise(prior.session.battle);
  const click = order.type === "attack" ? hit(order) : [button("delegate")];
  capture(name + "-final", prior, click);
  const test = await start(fixtures[name + "-final"].state);
  const replay = await test.command(order);
  assert.equal(replay.phase, "report");
  assert.deepEqual(replay.report, report.report);
  capture(name + "-report", replay, [button("ack")]);
}

// A wedge opens a two-hex line to the skirmishers in the first round.
async function tibur() {
  const game = await start();
  await game.command({ type: "recruit", rank: "heavy" });
  await game.command({ type: "formation", i: 1 });
  let s = await game.command({ type: "march" });
  let move;
  for (let i = 0; i < 150 && s.phase === "battle"; ++i) {
    const prior = s;
    const order = advise(s.session.battle);
    if (order.type === "move") move = { prior, order };
    if (
      !fixtures["tibur-strike"] &&
      order.type === "attack" &&
      attackPreview(s.session.battle.battle, order.unitId, order.targetUnitId)
        ?.charge
    ) {
      assert.equal(move.order.unitId, order.unitId);
      const { unitId, q, r } = move.order;
      capture("tibur-ready", move.prior, [
        select(unitId),
        pick("cell:" + q + "," + r),
        select(order.targetUnitId),
      ]);
      capture("tibur-strike", s, hit(order));
      const test = await start(fixtures["tibur-ready"].state);
      const moved = await test.command(move.order);
      assert.deepEqual(moved, fixtures["tibur-strike"].state);
      const strike = await test.command(order);
      assert.ok(
        strike.session.battle.events.some(
          (e) =>
            e.type === "unit-attacked" && e.charge && e.attackerId === unitId,
        ),
      );
    }
    s = await game.command(order);
    if (s.phase === "report") await lastAction("tibur", prior, s);
  }
  assert.ok(fixtures["tibur-strike"] && s.report?.orderEarned);
  const raised = await game.command({ type: "ack" });
  assert.deepEqual(raised.held, [0, 1]);
  capture("tibur-raised", raised);
}

// Same Conquest policy as traverse.mjs. The 12 map checkpoints all belong
// to one uninterrupted campaign, including its losses, promotions and AI.
async function conquest() {
  const game = await start();
  let s = game.getState();
  const act = async (type, params = {}) =>
    (s = await game.command({ type, ...params }));
  for (let i = 0; i < 20000 && s.phase !== "victory"; ++i) {
    const id = String(s.chapter + 1).padStart(2, "0");
    switch (s.phase) {
      case "map": {
        if (!fixtures["map-" + id]) capture("map-" + id, s, [button("march")]);
        while (s.roster.length < 8 && s.gold >= 34)
          await act("recruit", { rank: "heavy" });
        if (!s.roster.length && s.gold >= 17)
          await act("recruit", { rank: "light" });
        if (
          !s.supply ||
          s.roster.some((u) => u.hp <= 3) ||
          (s.roster.length < 4 && s.day < 6)
        ) {
          await act("rest");
          break;
        }
        const target = game
          .getMap()
          .sites.find((p) => route(s, p.i) === "Open");
        await act("inspect", { i: target.i });
        await act("march");
        if (!fixtures["battle-" + id])
          capture("battle-" + id, s, [button("delegate")]);
        break;
      }
      case "battle": {
        const prior = s;
        await act("delegate");
        if (s.phase === "report" && s.chapter === 11 && s.target === 10)
          await lastAction("rome", prior, s);
        break;
      }
      case "report":
        assert.ok(s.report.win);
        await act("ack");
        break;
      case "lost":
        await act("retry");
        break;
      case "chapter":
        if (s.chapter === 0) capture("first-chapter", s);
        await act("advance", { perk: 2 });
        break;
      default:
        throw Error("Unexpected phase: " + s.phase);
    }
  }
  assert.equal(s.phase, "victory");
  assert.equal(s.record.length, 120);
  assert.equal(s.record.filter((r) => r.orderEarned).length, 12);
  assert.ok(fixtures["rome-final"]);
  capture("conquered", s);
}

await tibur();
if (!process.argv.includes("--tibur")) await conquest();
process.stdout.write(JSON.stringify(fixtures) + "\n");
