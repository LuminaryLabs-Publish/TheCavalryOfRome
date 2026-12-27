import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openGame, readSave, writeSave } from "../imperium/campaign.mjs";
import {
  mapFor,
  route,
  theaters,
  encounter,
  hexes,
  key,
} from "../imperium/war.mjs";
import {
  createEncounterCombatState,
  reachableHexes,
} from "../tactical/hex-combat.mjs";
const source = (name) =>
  JSON.parse(
    readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
  );
const game = async (state) =>
  (
    await openGame({
      theater: source("theater"),
      field: source("field"),
      state,
    })
  ).n.campaign;
test("Sabine Road • genuine Sequence deployment, rejection, reload and retreat", async () => {
  const g = await game();
  const copy = g.getState();
  copy.gold = -1;
  assert.equal(g.getState().gold, 90);
  await g.command({ type: "inspect", i: 10 });
  await assert.rejects(g.command({ type: "march" }));
  await g.command({ type: "inspect", i: 1 });
  const s = await g.command({ type: "march" });
  assert.equal(s.session.battle.battle.units.length, 6);
  const u = s.session.battle.battle.units[0],
    dest = reachableHexes(s.session.battle.battle, u.id)[0];
  const moved = await g.command({ type: "move", unitId: u.id, ...dest });
  const loaded = await game(moved);
  assert.deepEqual(loaded.getState(), moved);
  await assert.rejects(loaded.command({ type: "move", unitId: u.id, ...dest }));
  let end = await loaded.command({ type: "end-turn" });
  assert.equal(end.session.battle.battle.turn, 2);
  end = await loaded.command({ type: "resign" });
  assert.equal(end.report.win, false);
  assert.deepEqual(end.held, [0]);
  await assert.rejects(loaded.command({ type: "resign" }));
});
test("every site, stance and deployment is valid and connected", () => {
  let count = 0;
  for (const t of theaters) {
    const map = mapFor(t.id);
    for (let target = 1; target <= 10; target++)
      for (let stance = 0; stance < 3; stance++) {
        const e = encounter({
          chapter: t.id,
          target,
          difficulty: "veteran",
          stance,
          roster: Array.from({ length: 8 }, (_, i) => ({
            id: "ala-" + i,
            type: ["light", "medium", "heavy"][i % 3],
          })),
        });
        const b = createEncounterCombatState(e);
        const keys = new Set(b.blockedCells),
          open = hexes(4).filter((c) => !keys.has(key(c.q, c.r))),
          seen = new Set([open[0]]);
        for (let a of seen)
          for (let c of open)
            if (
              Math.max(
                Math.abs(c.q - a.q),
                Math.abs(c.r - a.r),
                Math.abs(c.r + c.q - a.r - a.q),
              ) === 1
            )
              seen.add(c);
        assert.equal(seen.size, open.length, t.title + " " + target);
        assert.ok(map.sites[target].links.some((i) => i < target));
        count++;
      }
  }
  assert.equal(count, 360);
});
test("corrupt saves fall back to the prior valid command", async () => {
  const data = {},
    storage = { getItem: (k) => data[k], setItem: (k, v) => (data[k] = v) },
    g = await game();
  const first = g.getState();
  writeSave(storage, first);
  writeSave(storage, await g.command({ type: "march" }));
  data["rome.1"] = "{";
  assert.deepEqual(readSave(storage), { state: first, backup: true });
  assert.equal(
    writeSave(
      {
        getItem() {
          throw Error();
        },
      },
      first,
    ),
    false,
  );
});
test("all twelve capitals can fall by legal orders without skipping battles", async () => {
  const g = await game();
  let s = g.getState();
  const doIt = async (type, more = {}) =>
    (s = await g.command({ type, ...more }));
  for (let i = 0; i < 10000 && s.phase !== "victory"; i++) {
    if (s.phase === "map") {
      while (s.gold >= 34 && s.roster.length < 8)
        await doIt("recruit", { rank: "heavy" });
      if (!s.supply || s.roster.some((u) => u.hp <= 3)) {
        await doIt("rest");
        continue;
      }
      const open = g.getMap().sites.filter((x) => route(s, x.i) === "Open");
      await doIt("inspect", { i: open.at(-1).i });
      await doIt("march");
    } else if (s.phase === "battle") await doIt("delegate");
    else if (s.phase === "report") await doIt("ack");
    else if (s.phase === "chapter") await doIt("advance", { perk: 2 });
    else
      assert.fail(
        JSON.stringify([
          s.phase,
          s.chapter,
          s.day,
          s.roster.length,
          s.record.slice(-3),
        ]),
      );
  }
  assert.equal(s.phase, "victory");
  assert.equal(s.record.filter((x) => x.target === 10 && x.win).length, 12);
  console.log(
    "Campaign finished",
    s.record.length,
    "encounters",
    s.record.reduce((n, x) => n + x.rounds, 0),
    "rounds",
  );
});
test("reinforcement forecast matches the encounter and expires after a day", async () => {
  const { guardedRoad } = await import("../imperium/war.mjs");
  const g = await game();
  await g.command({ type: "rest" });
  const s = await g.command({ type: "rest" }),
    i = guardedRoad(s);
  assert.ok(i > 0);
  await g.command({ type: "inspect", i });
  const f = await g.command({ type: "march" });
  assert.equal(
    f.session.battle.battle.units.filter((u) => u.side === "defender").length,
    g.getMap().sites[i].foes + 1,
  );
  await g.command({ type: "resign" });
  assert.equal(guardedRoad(await g.command({ type: "ack" })), -1);
});

test("corrupted history, hands and invalid unit identity are rejected before presentation", async () => {
  const g = await game(),
    s = await g.command({ type: "march" });
  for (const corrupt of [
    (x) => x.record.push({}),
    (x) => (x.session.battle.battle.units[0].label = "missing"),
    (x) => x.session.battle.players.attacker.hand.pop(),
    (x) =>
      x.session.battle.events.push({
        type: "doctrine-played",
        cardType: "unknown",
      }),
  ]) {
    const copy = structuredClone(s);
    corrupt(copy);
    await assert.rejects(game(copy));
  }
});
test("deadline, retry and abstaining from an illegal march preserve the chapter", async () => {
  const g = await game();
  let s = await g.command({ type: "new", difficulty: "veteran" });
  for (let i = 0; i < 13; i++) s = await g.command({ type: "rest" });
  assert.equal(s.phase, "lost");
  await assert.rejects(g.command({ type: "march" }));
  s = await g.command({ type: "retry" });
  assert.deepEqual(
    [s.chapter, s.day, s.difficulty, s.phase],
    [0, 1, "veteran", "map"],
  );
});
