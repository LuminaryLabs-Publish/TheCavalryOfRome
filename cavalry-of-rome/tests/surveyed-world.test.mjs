import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  openGame,
  validate,
  readSave,
  writeSave,
} from "../imperium/campaign.mjs";
import { originalWorldHeight } from "../tactical/terrain-world.mjs";
import { fieldSurvey } from "../imperium/recon.mjs";
import { record, connect } from "../imperium/logistics.mjs";
import { NEXUS_ENGINE_VERSION } from "../vendor/runtime.mjs";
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
  ].map((k) => [
    k,
    JSON.parse(
      readFileSync(new URL("../imperium/" + k + ".nexus", import.meta.url)),
    ),
  ]),
);
const start = async (state) => (await openGame({ ...docs, state })).n.campaign;
test("Reconnaissance shows the measured East Ridge, has no side effects and matches deployment", async () => {
  assert.equal(NEXUS_ENGINE_VERSION, "0.0.7");
  const game = await start(),
    before = game.getState();
  const preview = await game.scout();
  assert.equal(preview.cells.length, 61);
  assert.equal(preview.routes.spans, 0);
  assert.ok(preview.routes.ranks[0] > preview.routes.ranks[2]);
  assert.equal(
    preview.cells.find((c) => !c.q && !c.r).base,
    originalWorldHeight(1203.3166666666664, 2363.85),
  );
  assert.match(fieldSurvey(preview), /High ground on the left/);
  assert.deepEqual(await game.scout(), preview);
  assert.deepEqual(before, game.getState());
  const next = await game.command({ type: "march" });
  assert.deepEqual(next.session.battle.battle.land, preview);
  assert.equal(await game.scout(), null);
  const altered = structuredClone(next);
  altered.session.battle.battle.land.index.fill(4);
  assert.throws(() => validate(altered));
  const blocked = structuredClone(preview);
  for (const c of blocked.cells) if (c.r === 0) c.type = "rock";
  assert.throws(() => connect({ request: { land: blocked } }), /No road/);
  assert.deepEqual(next, game.getState());
});
test("Legacy maps acquire a survey on their next march, never on a reload in battle", async () => {
  const old = (await openGame({ theater: docs.theater, field: docs.field })).n
    .campaign;
  const state = await old.command({ type: "march" });
  assert.equal(state.session.battle.battle.land, undefined);
  const game = await start(state);
  assert.deepEqual(game.getState(), state);
  await game.command({ type: "resign" });
  await game.command({ type: "ack" });
  await game.command({ type: "inspect", i: 2 });
  const next = await game.command({ type: "march" });
  assert.equal(next.session.battle.battle.land.key, "0/2");
});
test("The marshal can reopen a battle report without duplicating casualties, provinces or payment", async () => {
  const game = await start();
  let state = await game.command({ type: "march" });
  while (state.phase === "battle")
    state = await game.command({ type: "delegate" });
  assert.equal(state.phase, "report");
  assert.ok(state.report.win);
  const item = state.history.entries.at(-1);
  const dup = record({ request: { history: state.history, key: item.key } });
  assert.deepEqual(dup.history, state.history);
  const data = new Map();
  const storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
  assert.ok(writeSave(storage, state));
  const reload = await start(readSave(storage).state);
  const first = await reload.command({ type: "ack" });
  await assert.rejects(reload.command({ type: "ack" }));
  assert.equal(first.history.entries.length, 1);
  assert.equal(first.supply, state.supply);
  assert.equal(first.gold, state.gold);
  assert.deepEqual(first.realm, state.realm);
  assert.equal(first.held.filter((i) => i === 1).length, 1);
});
test("Changing an editable survey anchor changes one location without disturbing other fields", async () => {
  const doc = structuredClone(docs.landscape);
  doc.steps[0].bind.tibur.value.x += 36;
  const a = await start(),
    b = (await openGame({ ...docs, landscape: doc })).n.campaign;
  assert.notEqual((await a.scout()).origin, (await b.scout()).origin);
  for (const g of [a, b]) await g.command({ type: "inspect", i: 2 });
  assert.equal((await a.scout()).key, "0/2");
  assert.deepEqual(await a.scout(), await b.scout());
});
test("Reports distinguish fallen officers from new levies and escort duties from the theater order", async () => {
  const { validHistory, lossesFor } = await import("../imperium/logistics.mjs");
  const { history } = record({
    request: {
      history: null,
      key: "3/2/1/3/1",
      world: 3,
      army: [{ id: "ala-1", standard: "0/5" }, { id: "ala-2" }],
      survivors: [{ id: "ala-2" }, { id: "ala-3" }],
      report: {
        chapter: 2,
        target: 1,
        day: 3,
        win: true,
        rounds: 7,
        escort: true,
        orderEarned: false,
      },
    },
  });
  assert.ok(validHistory(history));
  assert.equal(lossesFor(history.entries[0]), "Sabinus · 5");
  assert.equal(history.entries[0].escort, true);
  history.entries[0].lostStandards[0] = "?unknown";
  assert.equal(validHistory(history), false);
});
