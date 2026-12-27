import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openGame, readSave, writeSave } from "../imperium/campaign.mjs";
import {
  encounter,
  mapFor,
  theaterOrder,
  guardedRoad,
} from "../imperium/war.mjs";
import { commander, savedGrain } from "../imperium/orders.mjs";
import { startCampaignBattle } from "../multiplayer/campaign-session.mjs";
import { dispatchMultiplayerAction } from "../multiplayer/turn-rules.mjs";
import { commanderBias } from "../multiplayer/server/opponent-ai.mjs";

const factory = (name) =>
  JSON.parse(
    readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
  );
const open = async (state) =>
  (
    await openGame({
      theater: factory("theater"),
      field: factory("field"),
      state,
    })
  ).n.campaign;
const chapters = Array.from({ length: 12 }, (_, chapter) => chapter);
function progress(chapter, targets = [], params = {}) {
  return {
    chapter,
    day: 3,
    held: [0, ...targets],
    record: targets.map((target) => ({
      chapter,
      target,
      win: true,
      day: 3,
      rounds: 4,
      lost: 0,
      escort: true,
      cover: true,
      ...params,
    })),
  };
}

test("Tibur escort survives, closes the final exchange once, and restores the captured province", async () => {
  const game = await open();
  await game.command({ type: "recruit", rank: "heavy" });
  await game.command({ type: "formation", i: 1 });
  let s = await game.command({ type: "march" }),
    last = 0,
    charged = false;
  for (let i = 0; i < 150 && s.phase === "battle"; i++) {
    last = s.session.battle.sequence;
    s = await game.command({ type: "delegate" });
    const events = s.session?.battle.events ?? s.report.events;
    charged ||= events.some((e) => e.type === "unit-attacked" && e.charge);
  }
  assert.equal(s.phase, "report");
  assert.ok(s.report.win && s.report.orderEarned && charged);
  assert.equal(s.report.events.at(-1).type, "battle-completed");
  assert.ok(s.report.events.every((e) => e.seq > last));
  assert.ok(!("events" in s.record[0]));
  assert.equal(s.supply, 11);
  const data = new Map(),
    storage = {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
    };
  assert.equal(writeSave(storage, s), true);
  const saved = await open(readSave(storage).state);
  const home = await saved.command({ type: "ack" });
  assert.deepEqual(home.held, [0, 1]);
  assert.equal(home.supply, s.supply);
  assert.equal(theaterOrder(home).complete, true);
  await assert.rejects(saved.command({ type: "ack" }));
});

test("all theaters have distinct roads, commanders, objectives and site terrain", () => {
  const graphs = new Set(),
    terrain = new Set(),
    blocks = new Set(),
    titles = new Set(),
    tactics = new Set();
  for (const chapter of chapters) {
    const o = theaterOrder(progress(chapter));
    assert.ok(o.doctrine && o.counter && o.goal && o.effect && !o.complete);
    const targets = o.sites.length ? o.sites : [1];
    assert.equal(
      theaterOrder(progress(chapter, targets)).complete,
      true,
      o.title,
    );
    assert.equal(
      theaterOrder(progress(chapter, targets, { win: false })).complete,
      false,
    );
    titles.add(o.title);
    tactics.add(commander(chapter));
    const map = mapFor(chapter);
    graphs.add(JSON.stringify(map.edges));
    for (let target = 1; target <= 10; target++) {
      const { board } = encounter({
        chapter,
        target,
        roster: [{ id: "ala-1", type: "heavy" }],
        stance: 0,
        difficulty: "normal",
      });
      terrain.add(JSON.stringify(board.featureCells));
      blocks.add(JSON.stringify(board.blockedCells));
    }
  }
  assert.deepEqual(
    [graphs.size, titles.size, tactics.size, terrain.size],
    [12, 12, 12, 120],
  );
  assert.ok(blocks.size >= 90);
});

test("orders use timing, surviving troops and terrain, and do not award a failed march", () => {
  const complete = (...args) => theaterOrder(progress(...args)).complete;
  assert.equal(complete(0, [1, 4], { lost: 1 }), false);
  assert.equal(complete(1, [1, 2], { day: 8 }), false);
  assert.equal(complete(1, [1, 2], { day: 7 }), true);
  assert.match(theaterOrder(progress(2, [3, 5])).effect, /Osca/);
  assert.match(theaterOrder(progress(2, [5, 3])).effect, /Saguntum/);
  assert.equal(complete(4, [2, 6], { escort: false }), false);
  assert.equal(complete(8, [5], { cover: false }), false);
  assert.equal(complete(10, [3], { rounds: 7 }), false);
  assert.equal(complete(11, [8]), false);
  assert.equal(guardedRoad(progress(5, [1, 3])), -1);
  assert.equal(
    savedGrain({
      chapter: 11,
      record: [{ chapter: 10, win: true, orderEarned: true }],
    }),
    3,
  );
  assert.equal(savedGrain({ chapter: 11, record: [] }), 0);
});

test("previously saved battle keeps the original map, next deployment advances to current terrain", async () => {
  const g = await open();
  await g.command({ type: "inspect", i: 2 });
  const s = await g.command({ type: "march" });
  const old = encounter({ ...s, legacy: true });
  assert.notDeepEqual(s.session.battle.battle.features, old.board.featureCells);
  s.session = startCampaignBattle(old);
  s.session.reinforced = false;
  const previous = await open(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(
    previous.getState().session.battle.battle.features,
    old.board.featureCells,
  );
  await previous.command({ type: "resign" });
  await previous.command({ type: "ack" });
  await previous.command({ type: "inspect", i: 2 });
  const next = await previous.command({ type: "march" });
  assert.deepEqual(
    next.session.battle.battle.features,
    encounter(s).board.featureCells,
  );
});

test("commander adjustment affects campaign only, the first ferry penalty expires before the second turn", async () => {
  const g = await open();
  const s = await g.command({ type: "march" });
  let t = s.session.battle;
  const action = { type: "attack", unitId: "enemy-0", targetUnitId: "ala-2" };
  t.tactic = "escort";
  assert.ok(commanderBias(t, "defender", action) > 0);
  assert.equal(commanderBias(t, "attacker", action), 0);
  delete t.tactic;
  assert.equal(commanderBias(t, "defender", action), 0);
  t.ferriesCut = true;
  const end = (side) =>
    dispatchMultiplayerAction(t, side, { type: "end-turn" }).state;
  t = end("attacker");
  assert.equal(t.players.defender.command, 2);
  t = end("defender");
  t = end("attacker");
  assert.equal(t.players.defender.command, 4);
});
