// From repository root, run node tools/frontier-check.mjs.
// Deliberately use the same factory definition and campaign commands as the player.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createEngine } from "../cavalry-of-rome/vendor/runtime.mjs";
import { openGame } from "../cavalry-of-rome/imperium/campaign.mjs";
import { route, mapFor } from "../cavalry-of-rome/imperium/war.mjs";
import {
  frontierOps,
  requestWar,
  civilLedger,
} from "../cavalry-of-rome/imperium/frontier.mjs";
import {
  frontWindow,
  sectorAt,
  provinceKey,
  surface,
} from "../cavalry-of-rome/imperium/frontier-map.mjs";
const load = (n) =>
  JSON.parse(
    readFileSync(
      new URL("../cavalry-of-rome/imperium/" + n + ".nexus", import.meta.url),
    ),
  );
const docs = Object.fromEntries(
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
    "eagles",
  ].map((name) => [name, load(name)]),
);
const engine = createEngine({ sequence: { operations: frontierOps } });
const factory = engine.n.sequence.prepare(docs.frontier);
const counters = {
  seeds: 0,
  signatures: new Set(),
  maps: new Set(),
  retries: 0,
  crossings: 0,
  maxWorkingSet: 0,
  maxBytes: 0,
  campaigns: 0,
  orders: 0,
  diplomacy: 0,
  capitals: 0,
  defeats: 0,
  battles: 0,
  turns: 0,
};
function checkVictoryPaths(war) {
  const map = mapFor(war.chapter, { war });
  // Every route must have an open adjacent step, meet the seal quota and
  // reach its capital within the Veteran deadline without relying on bonuses.
  assert.ok(war.routes.length >= 2);
  for (const path of war.routes) {
    const s = { held: [0], chapter: war.chapter, frontier: { war } };
    for (const i of path) {
      assert.equal(route(s, i), "Open");
      s.held.push(i);
    }
    assert.equal(s.held.at(-1), 10);
    assert.ok(path.length <= 13);
  }
  assert.notEqual(war.routes[0][0], war.routes[1][0]);
  assert.equal(new Set(map.names).size, 11);
  assert.ok(map.sites.every((v) => v.foes <= 6));
}
for (let i = 0; i < 10000; i++) {
  const request = requestWar({
    seed: i,
    serial: 2,
    x: (i % 200) - 100,
    z: Math.floor(i / 100) - 50,
    turn: i * 4,
    history: [],
    regions: {},
    relations: [0, 0, 0, 0, 0, 0],
  });
  const { war } = await factory.run({ request });
  if (i % 100 === 0)
    assert.deepEqual(war, (await factory.run({ request })).war);
  checkVictoryPaths(war);
  counters.maps.add(war.chapter);
  counters.signatures.add(war.signature);
  counters.retries += war.retries;
  counters.seeds++;
}
assert.equal(counters.maps.size, 12);
const seed = 9271;
let pos = { x: 0, z: 0 };
for (let i = 0; i < 1000; i++) {
  const east = i % 3 === 0;
  const next = { x: pos.x + Number(east), z: pos.z + Number(!east) };
  const a = sectorAt(seed, pos.x, pos.z),
    b = sectorAt(seed, next.x, next.z);
  assert.deepEqual(
    a.borders[east ? "east" : "south"],
    b.borders[east ? "west" : "north"],
  );
  for (let j = 0; j <= 16; j++) {
    const t = j / 16;
    assert.equal(
      surface(seed, pos.x, pos.z, east ? 1 : t, east ? t : 1),
      surface(seed, next.x, next.z, east ? 0 : t, east ? t : 0),
    );
  }
  const view = frontWindow(seed, next.x, next.z);
  assert.equal(view.filter((c) => c.near).length, 9);
  assert.equal(view.length, 49);
  counters.maxWorkingSet = Math.max(counters.maxWorkingSet, view.length);
  pos = next;
  counters.crossings++;
}
const open = async (state) => (await openGame({ ...docs, state })).n.campaign;
let g = await open();
let s = g.getState();
async function command(type, props) {
  s = await g.command({ type, ...props });
  counters.orders++;
}
await command("frontier-new", { seed });
const directions = ["east", "south", "west", "north"];
for (let i = 0; i < 100; i++) {
  assert.equal(s.frontier.serial, i + 1);
  assert.ok(
    !s.frontier.history.some(
      (entry) => entry.signature === s.frontier.war.signature,
    ),
  );
  if (i % 5 === 0 || s.frontier.history[0]?.outcome === "treaty") {
    let remaining = 1800;
    while (!s.frontier.outcome && --remaining) {
      if (s.phase === "report") await command("ack");
      else if (s.phase === "battle") await command("delegate");
      else if (s.phase === "map") {
        while (s.roster.length < 8 && s.gold >= 34)
          await command("recruit", { rank: "heavy" });
        if (!s.roster.length && s.gold >= 17)
          await command("recruit", { rank: "light" });
        if (!s.supply || s.roster.some((u) => u.hp <= 3)) {
          await command("rest");
          continue;
        }
        const roads = g.getMap().sites.filter((v) => route(s, v.i) === "Open");
        await command("inspect", { i: roads.at(-1).i });
        await command("march");
      } else throw Error(s.phase);
    }
    assert.ok(remaining > 0);
  } else if (i % 7 === 0) {
    while (!s.frontier.outcome) await command("rest");
  } else {
    if (!s.frontier.works) await command("frontier-works");
    await command("frontier-pact");
  }
  const f = s.frontier;
  assert.ok(f.outcome);
  assert.ok(f.history.length <= 12);
  counters.maxBytes = Math.max(
    counters.maxBytes,
    Buffer.byteLength(JSON.stringify(s)),
  );
  counters.campaigns++;
  if (i % 10 === 0) {
    g = await open(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(g.getState(), s);
  }
  if (i < 99) await command("frontier-cross", { direction: directions[i % 4] });
}
counters.battles = s.frontier.battles;
counters.defeats = s.frontier.losses;
counters.diplomacy = s.frontier.treaties;
counters.capitals = s.frontier.wins;
assert.ok(
  counters.battles &&
    counters.capitals &&
    counters.defeats &&
    counters.diplomacy,
);
const remembered = s.frontier.regions[provinceKey(0, 0)];
const after = civilLedger(remembered, s.frontier.turn + 10000);
assert.equal(after.works, remembered.works);
assert.equal(after.outcome, remembered.outcome);
let current = remembered;
for (let n = 1; n <= 10000; n++)
  current = civilLedger(current, s.frontier.turn + n);
assert.deepEqual(current, after);
counters.turns = 10000;
console.log(
  JSON.stringify({
    ...counters,
    signatures: counters.signatures.size,
    maps: counters.maps.size,
  }),
);
