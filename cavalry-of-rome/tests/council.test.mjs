import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  openGame,
  capacity,
  readSave,
  writeSave,
} from "../imperium/campaign.mjs";
import { council, rewardCouncil } from "../imperium/council.mjs";
import { guardedRoad, theaters } from "../imperium/war.mjs";

const source = (name) =>
  JSON.parse(
    readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
  );
const open = async (state) =>
  (
    await openGame({
      state,
      theater: source("theater"),
      field: source("field"),
    })
  ).n.campaign;
const choose = (game, i) => game.command({ type: "council", i });
const saves = () => {
  const data = new Map();
  return { setItem: (k, v) => data.set(k, v), getItem: (k) => data.get(k) };
};

test("Tibur decision can change until first march, then locks even after withdrawal", async () => {
  const game = await open();
  const original = game.getState();
  assert.equal(council(original).active, null);
  for (const i of [2, -1, false, "0", undefined])
    await assert.rejects(choose(game, i));
  assert.deepEqual(game.getState(), original);
  const data = saves();
  await choose(game, 0);
  assert.equal(council(await choose(game, null)).active, null);
  const ready = await choose(game, 1);
  assert.ok(writeSave(data, ready));
  const restored = await open(readSave(data).state);
  await restored.command({ type: "formation", i: 1 });
  const battle = await restored.command({ type: "march" });
  assert.equal(battle.session.battle.players.attacker.command, 5);
  assert.ok(writeSave(data, battle));
  const loaded = await open(readSave(data).state);
  assert.deepEqual(loaded.getState(), JSON.parse(JSON.stringify(battle)));
  await assert.rejects(choose(loaded, 0));
  const defeat = await loaded.command({ type: "resign" });
  assert.equal(defeat.report.councilEffect, undefined);
  const home = await loaded.command({ type: "ack" });
  assert.equal(council(home).available, false);
  await assert.rejects(choose(loaded, null));
  assert.equal(council(loaded.getState()).active.name, "Race ahead");
});

test("Tibur escort grants its actual supply once and retains its report on reload", async () => {
  const game = await open();
  await choose(game, 0);
  await game.command({ type: "recruit", rank: "heavy" });
  await game.command({ type: "formation", i: 1 });
  let s = await game.command({ type: "march" });
  for (let n = 0; n < 150 && s.phase === "battle"; n++)
    s = await game.command({ type: "delegate" });
  assert.ok(s.report.win && s.report.orderEarned);
  assert.equal(s.report.councilEffect, "+1 supply");
  assert.equal(s.supply, 12);
  const store = saves();
  assert.ok(writeSave(store, s));
  const loaded = await open(readSave(store).state);
  const home = await loaded.command({ type: "ack" });
  assert.equal(home.supply, 12);
  assert.equal(home.record[0].councilEffect, "+1 supply");
  await assert.rejects(loaded.command({ type: "ack" }));
});

test("Each chapter retains its own choice. Retry clears only this chapter. Invalid histories recover.", async () => {
  const base = (await open()).getState();
  assert.equal(base.councils, undefined);
  const names = new Set();
  const history = {};
  for (const { id } of theaters) {
    const g = await open({ ...base, chapter: id, councils: history });
    const { available, active, options } = council(g.getState());
    assert.ok(available && !active);
    for (const [i, option] of options.entries()) {
      names.add(option.name);
      const picked = await choose(g, i);
      assert.deepEqual(council(picked).active, option);
      assert.equal(picked.day, base.day);
    }
    history[id] = id % 2;
  }
  assert.equal(names.size, 24);
  const g = await open({ ...base, chapter: 11, councils: history, day: 18 });
  assert.equal((await g.command({ type: "rest" })).phase, "lost");
  const retry = await g.command({ type: "retry" });
  assert.equal(council(retry).active, null);
  for (let i = 0; i < 11; i++) assert.equal(council(retry, i).index, i % 2);
  assert.equal(council(await g.command({ type: "new" })).active, null);
  const data = saves();
  data.setItem("rome.backup", JSON.stringify(base));
  for (const councils of [
    null,
    [],
    { "00": 1 },
    { 0: "0" },
    { 1: 1 },
    { 0: 2 },
    { 0: false },
  ]) {
    data.setItem("rome.1", JSON.stringify({ ...base, councils }));
    assert.deepEqual(readSave(data), { state: base, backup: true });
  }
});

test("Reserve preview and deployment agree with the high road blocked", async () => {
  const base = (await open()).getState();
  const initial = { ...base, chapter: 3, day: 3 };
  const target = guardedRoad(initial);
  assert.ok(target > 0);
  const game = await open({ ...initial, target });
  assert.equal(guardedRoad(await choose(game, 0)), -1);
  const field = await game.command({ type: "march" });
  assert.equal(field.session.reinforced, false);
  assert.equal(
    field.session.battle.battle.units.filter((u) => u.side === "defender")
      .length,
    game.getMap().sites[target].foes,
  );
});

test("Council deployments change the promised resources, troops and tactics only under their stated conditions", async () => {
  const base = (await open()).getState();
  async function field(chapter, index, target = 1, extra = {}) {
    const state = {
      ...base,
      chapter,
      target,
      councils: { [chapter]: index },
      ...extra,
    };
    const game = await open(state);
    const battle = await game.command({ type: "march" });
    return battle.session.battle;
  }
  const unit = (t, type, side = "defender") =>
    t.battle.units.find((u) => u.type === type && u.side === side);
  const opening = (t) => t.players.attacker;
  const card = (t, id) => {
    const p = opening(t);
    assert.ok(p.hand.some((c) => c.type === id));
    assert.equal(
      new Set([...p.hand, ...p.drawPile].map((c) => c.instanceId)).size,
      24,
    );
  };
  assert.equal(opening(await field(0, 1)).command, 4);
  assert.equal(opening(await field(1, 1, 2)).momentum, 2);
  assert.equal(opening(await field(1, 1)).momentum, 0);
  card(await field(2, 0, 6, { held: [0, 1, 3] }), "reserve-cohort");
  assert.equal(
    unit(await field(2, 1, 7, { held: [0, 2, 5] }), "heavy").morale,
    60,
  );
  assert.equal(unit(await field(2, 1), "heavy").morale, 80);
  assert.equal(unit(await field(4, 0), "medium", "attacker").morale, 93);
  assert.equal(opening(await field(5, 0)).supply, 6);
  assert.equal(unit(await field(5, 1), "light").strength, 5);
  assert.equal(
    unit(await field(6, 0, 6, { held: [0, 1, 4] }), "medium").morale,
    62,
  );
  assert.equal(
    (await field(7, 0, 8, { held: [0, 1, 3, 6] })).players.defender.supply,
    1,
  );
  card(await field(7, 1), "marching-cadence");
  assert.equal(unit(await field(8, 0, 1, { stance: 2 }), "light").morale, 58);
  assert.equal(
    unit(await field(10, 0, 3, { held: [0, 1] }), "light").morale,
    65,
  );
  assert.equal(unit(await field(11, 0), "medium").morale, 68);
  for (const both of [true, false]) {
    const held = [0, 1, 3, 4, 6, 7, 8, ...(both ? [9] : [])];
    const t = await field(11, 1, 10, { held });
    assert.ok(
      t.battle.units
        .filter((u) => u.side === "defender")
        .every((u) => u.strength === (both ? 5 : 6)),
    );
  }
});

test("Capture incentives respect routes, surviving units, round deadlines and caps", () => {
  const win = (chapter, index, changes = {}, field = {}) => {
    const state = {
      chapter,
      councils: { [chapter]: index },
      target: 1,
      held: [0, 1],
      supply: 7,
      gold: 90,
      roster: [
        { type: "heavy", hp: 4 },
        { type: "medium", hp: 6 },
      ],
      report: {},
      ...changes,
    };
    const b = {
      turn: 5,
      units: state.roster.map((u, i) => ({
        ...u,
        status: "ready",
        side: "attacker",
        strength: u.hp,
        r: i,
      })),
      ...field,
    };
    rewardCouncil(state, b, capacity);
    return state;
  };
  assert.equal(win(0, 0, {}, { units: [] }).supply, 7);
  assert.equal(win(1, 0).gold, 108);
  assert.equal(win(1, 0, { target: 4 }).gold, 90);
  assert.deepEqual(
    win(3, 1).roster.map((u) => u.hp),
    [5, 6],
  );
  assert.equal(win(4, 1).gold, 104);
  assert.equal(win(6, 1, { held: [0, 1, 3, 6] }).gold, 110);
  assert.equal(win(6, 1).gold, 90);
  assert.equal(win(8, 1, {}, { turn: 6 }).roster[0].hp, 6);
  assert.equal(win(8, 1, {}, { turn: 7 }).roster[0].hp, 4);
  assert.equal(win(9, 0).supply, 8);
  assert.equal(win(9, 0, {}, { turn: 6 }).supply, 7);
  const oasis = win(9, 1, { target: 2, supply: 19 });
  assert.equal(oasis.supply, 20);
  assert.equal(oasis.report.councilEffect, "+1 supply");
  assert.equal(win(10, 1).gold, 90);
  assert.equal(
    win(
      10,
      1,
      {},
      {
        units: [
          {
            side: "attacker",
            type: "heavy",
            status: "ready",
            strength: 1,
            r: 1,
          },
        ],
      },
    ).gold,
    106,
  );
});
