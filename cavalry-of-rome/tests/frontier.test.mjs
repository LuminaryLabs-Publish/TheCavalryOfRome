import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openGame, validate } from "../imperium/campaign.mjs";
import { route } from "../imperium/war.mjs";
import {
  sectorAt,
  frontWindow,
  provinceKey,
  surface,
} from "../imperium/frontier-map.mjs";
import { frontierMap, validateFrontier } from "../imperium/frontier.mjs";
import { readFrontier, save } from "../imperium/frontier-view.mjs";

const factory = (name) =>
  JSON.parse(
    readFileSync(new URL("../imperium/" + name + ".nexus", import.meta.url)),
  );
const documents = Object.fromEntries(
  [
    "theater",
    "field",
    "frontier",
    "landscape",
    "routes",
    "settlement",
    "aftermath",
    "maneuver",
    "siege",
  ].map((name) => [name, factory(name)]),
);
const open = async (state) =>
  (await openGame({ ...documents, state })).n.campaign;
const act = (g, type, props) => g.command({ type, ...props });
const start = (g, seed = 276) => act(g, "frontier-new", { seed });
const assertPlan = async (g) => {
  const { war } = g.getState().frontier;
  const state = await act(g, "frontier-works");
  assert.ok(state.frontier.works);
  assert.ok(state.gold < 160);
  await assert.rejects(act(g, "frontier-works"));
  return war;
};

test("adjacent sectors share borders and elevations even across the negative origin", () => {
  for (const [x, z] of [
    [0, 0],
    [-1, -1],
    [1000001, -90000000],
    [-2147483649, 4294967296],
  ]) {
    const seed = 177;
    const here = sectorAt(seed, x, z);
    const east = sectorAt(seed, x + 1, z),
      south = sectorAt(seed, x, z + 1);
    assert.deepEqual(here.borders.east, east.borders.west);
    assert.deepEqual(here.borders.south, south.borders.north);
    for (let i = 0; i <= 16; i++) {
      assert.equal(
        surface(seed, x, z, 1, i / 16),
        surface(seed, x + 1, z, 0, i / 16),
      );
      assert.equal(
        surface(seed, x, z, i / 16, 1),
        surface(seed, x, z + 1, i / 16, 0),
      );
    }
    assert.deepEqual(sectorAt(seed, x, z), here);
    const window = frontWindow(seed, x, z);
    assert.equal(window.length, 49);
    assert.equal(window.filter((cell) => cell.near).length, 9);
    assert.equal(new Set(window.map((cell) => cell.key)).size, 49);
  }
});

test("the installed factory opens reproducible wars without changing ordinary story play", async () => {
  const g = await open(),
    h = await open();
  const story = g.getState();
  const s = await start(g);
  assert.deepEqual(await start(h), s);
  assert.deepEqual(g.getMap(), frontierMap(s));
  assert.equal(s.frontier.serial, 1);
  assert.equal(s.chapter, 5);
  assert.equal(s.frontier.war.kind, 0);
  assert.equal(new Set(g.getMap().names).size, 11);
  assert.equal(route(s, 1), "Open");
  assert.equal(route(s, 2), "Open");
  const returned = await act(g, "frontier-story", { state: story });
  assert.deepEqual(returned, story);
  await assert.rejects(act(g, "frontier-new", { seed: 1, inherit: true }));
});

test("a treaty settles a finite war once and endures travel, defeat and retirement", async () => {
  const g = await open();
  const first = await start(g);
  const war = await assertPlan(g);
  const done = await act(g, "frontier-pact");
  assert.equal(done.frontier.outcome, "treaty");
  assert.equal(done.frontier.treaties, 1);
  await assert.rejects(act(g, "frontier-pact"));
  await assert.rejects(act(g, "frontier-cross", { direction: "below" }));
  await assert.rejects(act(g, "march"));
  const home = g.getMap();
  const h = await open(JSON.parse(JSON.stringify(done)));
  const east = await act(h, "frontier-cross", { direction: "east" });
  assert.equal(east.frontier.serial, 2);
  assert.equal(east.frontier.x, 1);
  assert.equal(east.frontier.z, 0);
  assert.notEqual(war.key, east.frontier.war.key);
  let state = east;
  while (state.phase === "map" && !state.frontier.outcome)
    state = await act(h, "rest");
  assert.equal(state.frontier.outcome, "defeat");
  state = await act(h, "frontier-cross", { direction: "west" });
  assert.equal(state.frontier.serial, 3);
  assert.deepEqual(h.getMap().names, home.names);
  assert.equal(state.frontier.treaties, 1);
  assert.equal(state.frontier.losses, 1);
  assert.equal(state.frontier.regions[provinceKey(0, 0)].outcome, "treaty");
  assert.equal(state.frontier.regions[provinceKey(0, 0)].works, true);
  assert.ok(state.frontier.turn > first.frontier.turn);
  const retired = await act(h, "frontier-retire");
  assert.ok(retired.frontier.retired);
  await assert.rejects(act(h, "march"));
  await assert.rejects(act(h, "frontier-cross", { direction: "north" }));
  assert.deepEqual((await open(retired)).getState(), retired);
});

test("a generated march goes through the same combat, validated save and aftermath", async () => {
  const g = await open();
  await start(g);
  await act(g, "recruit", { rank: "heavy" });
  const battle = await act(g, "march");
  assert.equal(battle.phase, "battle");
  assert.equal(battle.session.battle.battle.radius, 4);
  const h = await open(JSON.parse(JSON.stringify(battle)));
  let s = battle;
  for (let i = 0; i < 200 && s.phase === "battle"; i++) {
    s = await act(g, "delegate");
    assert.equal(JSON.stringify(s), JSON.stringify(await act(h, "delegate")));
  }
  assert.equal(s.phase, "report");
  assert.equal(s.frontier.battles, 1);
  const copy = await open(JSON.parse(JSON.stringify(s)));
  const next = await act(copy, "ack");
  assert.equal(next.frontier.battles, 1);
  await assert.rejects(act(copy, "ack"));
  assert.deepEqual(next.frontier.history, []);
});

test("separate local save rotates a validated backup without touching the story", async () => {
  const data = new Map([
    ["rome.1", "story"],
    ["rome.backup", "old"],
  ]);
  const storage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  const g = await open();
  const story = g.getState(),
    first = await start(g);
  assert.equal(save(storage, story, validate), false);
  assert.ok(save(storage, first, validate));
  const second = await act(g, "frontier-works");
  assert.ok(save(storage, second, validate));
  assert.deepEqual(readFrontier(storage, validate).state, second);
  const key = [...data.keys()].find(
    (k) => data.get(k) === JSON.stringify(second),
  );
  assert.ok(key);
  assert.equal(
    save(
      {
        ...storage,
        setItem: (k, v) => {
          if (k === key) throw Error("Full");
          data.set(k, v);
        },
      },
      first,
      validate,
    ),
    false,
  );
  assert.deepEqual(readFrontier(storage, validate).state, second);
  data.set(key, "{");
  assert.ok(readFrontier(storage, validate).backup);
  assert.equal(data.get("rome.1"), "story");
  assert.equal(data.get("rome.backup"), "old");
  const corrupt = structuredClone(first);
  corrupt.frontier.war.seed++;
  assert.throws(() => validateFrontier(corrupt));
  await assert.rejects(act(g, "frontier-resume", { state: corrupt }));
});

test("public works deliver real stores and a signed treaty commits the repaired crossing", async () => {
  const game = await open(),
    opening = await start(game, 9001);
  const site = opening.frontier.war.target;
  const town = opening.realm.sites[site];
  assert.equal(town.damage, 2);
  await assert.rejects(act(game, "frontier-pact"));
  const repaired = await act(game, "frontier-works");
  const current = repaired.realm.sites[site];
  assert.equal(current.stock, town.stock + 1);
  assert.equal(current.book.relief, town.book.relief + 1);
  assert.equal(current.damage, 0);
  assert.equal(current.scar, "broken");
  assert.ok(current.trust > town.trust);
  assert.equal(repaired.supply, opening.supply - 1);
  assert.equal(repaired.gold, opening.gold - opening.frontier.war.price);
  const peace = await act(game, "frontier-pact");
  assert.ok(peace.frontier.regions["0/0"].projects & 1);
  const next = await act(game, "frontier-cross", { direction: "south" });
  await act(game, "frontier-works");
  await assert.rejects(act(game, "frontier-pact"));
  const other = await open(next);
  let late = next;
  while (late.day <= next.frontier.war.deadline)
    late = await act(other, "rest");
  await assert.rejects(act(other, "frontier-works"));
});

test("completed story forks a capped cadre while retaining lifetime records", async () => {
  const g = await open();
  const sample = g.getState();
  // Isolated victory boundary fixture. The full journey is checked separately.
  sample.chapter = 11;
  sample.phase = "victory";
  sample.held = [0, 1, 2, 3, 4, 6, 8, 10];
  sample.fame = 440;
  sample.roster[0].wins = 120;
  sample.roster.push({ id: "ala-5", type: "light", hp: 6, wins: 24 });
  sample.serial = 5;
  const game = await open(sample);
  const before = JSON.stringify(game.getState());
  const expedition = await act(game, "frontier-new", {
    seed: 31,
    inherit: true,
  });
  assert.equal(expedition.frontier.legacy.renown, 440);
  assert.equal(expedition.roster.length, 4);
  assert.equal(expedition.frontier.veterans["ala-1"], 120);
  assert.equal(expedition.frontier.veterans["ala-2"], 24);
  // A refit renumbers deployment slots. Officers must keep their own standard.
  assert.equal(expedition.roster[1].standard,"0/5");
  const duplicate=structuredClone(expedition);
  duplicate.roster[1].standard="0/1";
  assert.throws(()=>validate(duplicate));
  await act(game,"frontier-works");
  await act(game,"frontier-pact");
  const next=await act(game,"frontier-cross",{direction:"north"});
  assert.equal(next.roster[1].standard,"0/5");
  assert.deepEqual((await open(next)).getState().roster,next.roster);
  const returned = await act(game, "frontier-story", {
    state: JSON.parse(before),
  });
  assert.equal(JSON.stringify(returned), before);
  const invalid = structuredClone(expedition);
  invalid.frontier.war.sector.region = "<broken>";
  await assert.rejects(act(game, "frontier-resume", { state: invalid }));
  assert.equal(JSON.stringify(game.getState()), before);
});
