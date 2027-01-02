// One active war is a normal campaign chapter. World addresses, pact history,
// lifetime statistics and the changing frontier have their own versioned state.
import { standardOf } from "./logistics.mjs";
import { mapFor } from "./war.mjs";
import { restoreWorks } from "./eagles.mjs";
import { provinceState } from "./settlement.mjs";
import { digest, neighbors, provinceKey, sectorAt } from "./frontier-map.mjs";
const check = (ok, message) => {
  if (!ok) throw Error(message);
};
const integer = (n, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const point = (n) => integer(n, -(2 ** 38), 2 ** 38);
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const factionCount = 6;
const outcomes = ["treaty", "victory", "defeat"];
const operation = (id, inputs, outputs, execute) => ({
  id,
  version: "1",
  pure: true,
  inputs,
  outputs,
  execute,
});
export const frontierMap = (s) => mapFor(s.chapter, s.frontier);

function checkTowns(towns) {
  return (
    towns === null ||
    (Array.isArray(towns) &&
      towns.length === 11 &&
      towns.every(
        (t) =>
          Array.isArray(t) &&
          t.length === 5 &&
          integer(t[0], 0, 100) &&
          integer(t[1], 0, 100) &&
          integer(t[2], 0, 3) &&
          integer(t[3], 0, 9999) &&
          [null, "raid", "battle", "broken"].includes(t[4]),
      ))
  );
}

// Sleeping regions change at a fixed strategic cadence. The result is the
// same whether the commander visits every turn or comes back after years.
export function civilLedger(record, turn) {
  check(integer(turn, record.turn), "Invalid province clock");
  const elapsed = turn - record.turn;
  if (!elapsed) return record;
  const calm = record.outcome !== "defeat";
  const steps = Math.floor(turn / 8) - Math.floor(record.turn / 8);
  const toward = (value, goal) =>
    value + Math.sign(goal - value) * Math.min(steps, Math.abs(value - goal));
  return {
    ...record,
    turn,
    towns:
      record.towns?.map(([unrest, trust, damage, stock, scar]) => [
        toward(unrest, calm ? 8 : 50),
        toward(trust, calm ? 70 : 25),
        calm ? Math.max(0, damage - steps) : damage,
        toward(stock, calm ? 8 : 3),
        scar,
      ]) ?? null,
  };
}
export function requestWar(f) {
  const prev = f.regions[provinceKey(f.x, f.z)];
  const returnTo = prev ? civilLedger(prev, f.turn) : null;
  return {
    world: f.seed,
    x: f.x,
    z: f.z,
    serial: f.serial,
    turn: f.turn,
    previous: f.history.map((r) => r.signature),
    relations: f.relations,
    returnTo,
  };
}
function propose({ request: r, sector }) {
  const seed = digest(r.world, "war", sector.key, r.serial);
  const home = r.serial === 1;
  // Repeated conflicts re-use the land, not the objective or the previous
  // army. A finite list of candidate mandates guarantees a distinct choice.
  let rival,
    kind,
    target,
    signature,
    retries = 0;
  const suits = [];
  for (let i = 0; i < factionCount; i++) {
    // Warriors who lost an earlier war return with greater urgency.
    const score = (digest(seed, "faction", i) % 100) - r.relations[i] * 7;
    suits.push({ i, score });
  }
  suits.sort((a, b) => b.score - a.score || a.i - b.i);
  for (let j = 0; j < 3; j++) {
    rival = home ? 0 : suits[j].i;
    kind = home ? 0 : 1 + (digest(seed, "objective", j) % 7);
    target = home ? 1 : 1 + (digest(seed, "approach", j) % 5);
    signature = [kind, sector.chapter, rival, target].join("/");
    if (!r.previous.includes(signature)) break;
    retries++;
  }
  if (retries === 3) {
    // At most twelve entries are excluded from 35 possible fallback
    // contracts. Never initiate another random retry cycle.
    outer: for (kind = 1; kind <= 7; kind++)
      for (target = 1; target <= 5; target++) {
        signature = [kind, sector.chapter, rival, target].join("/");
        if (!r.previous.includes(signature)) break outer;
      }
  }
  const pressure = Number(
    !home && (r.relations[rival] < -1 || r.returnTo?.outcome === "defeat"),
  );
  const reclaimed =
    r.returnTo?.outcome === "victory" || r.returnTo?.outcome === "treaty";
  return {
    draft: {
      seed,
      key: [r.world, sector.key, r.serial].join("/"),
      sector,
      chapter: sector.chapter,
      rival,
      kind,
      target,
      signature,
      retries,
      pressure,
      reclaimed,
      quota: 4 + (seed % 2),
      towns: r.returnTo?.towns ?? null,
      deadline: 7 + (seed % 4),
      price: home
        ? 18
        : clamp(24 + (seed % 9) - 2 * r.relations[rival], 12, 42),
    },
  };
}
function certify({ draft }) {
  const map = mapFor(draft.chapter, { war: draft });
  // Keep one independent assault lane from each of the two starting roads.
  // Both must reach the capital with the starting stores on Veteran.
  const routes =
    draft.quota === 4
      ? [
          [1, 3, 6, 8, 10],
          [2, 5, 7, 9, 10],
        ]
      : [
          [1, 3, 4, 6, 8, 10],
          [2, 5, 4, 7, 9, 10],
        ];
  for (const road of routes) {
    const held = new Set([0]);
    for (const i of road) {
      check(
        !held.has(i) && map.sites[i].links.some((j) => held.has(j)),
        "Blocked frontier road",
      );
      check(i !== 10 || held.size > map.quota, "Capital unavailable");
      held.add(i);
    }
    check(road.length <= 7 && held.has(10), "Insufficient frontier stores");
  }
  return { war: { ...draft, routes } };
}
export const frontierOps = [
  operation(
    "rome.border",
    { request: "object" },
    { sector: "object" },
    ({ request: r }) => ({
      sector: sectorAt(r.world, r.x, r.z),
    }),
  ),
  operation(
    "rome.mandate",
    { request: "object", sector: "object" },
    { draft: "object" },
    propose,
  ),
  operation(
    "rome.victorypaths",
    { draft: "object" },
    { war: "object" },
    certify,
  ),
];

function create(seed, inherit) {
  check(integer(seed, 0, 0xffffffff), "Invalid world seed");
  return {
    version: 1,
    seed,
    x: 0,
    z: 0,
    serial: 1,
    turn: 0,
    history: [],
    regions: {},
    relations: Array(factionCount).fill(0),
    outcome: null,
    works: false,
    retired: false,
    treaties: 0,
    wins: 0,
    losses: 0,
    battles: 0,
    fallen: 0,
    glory: 0,
    veterans: {},
    legacy: inherit
      ? {
          renown: inherit.fame,
          victories: inherit.record.filter((r) => r.win).length,
        }
      : null,
  };
}
async function muster(ctx, f, source, travel = 0) {
  const { begin, document, sequence } = ctx;
  check(document, "Missing frontier factory");
  const { war } = await sequence
    .prepare(document)
    .run({ request: requestWar(f) });
  const s = begin(source?.difficulty ?? "normal", war.chapter);
  const returning = f.regions[war.sector.key];
  f.war = war;
  f.works = !!(returning?.projects & (1 << war.kind));
  f.outcome = null;
  f.briefing = true;
  s.frontier = f;
  restoreWorks(s);
  if (source?.frontier && source.history) s.history = source.history;
  const previous = f.history[0]?.outcome;
  // Refit a small cadre. Renumber the local roster so neither serial nor
  // the story save's win cap can eventually strand the player.
  const carried = (source?.roster ?? [])
    .slice()
    .sort((a, b) => b.wins - a.wins)
    .slice(0, 4);
  const veterans = {};
  carried.forEach((unit, i) => {
    const id = s.roster[i].id;
    const wins = Math.min(120, unit.wins ?? 0);
    s.roster[i] = {
      id,
      type: unit.type,
      standard: standardOf(unit, source?.frontier?.serial === undefined ? 0 : f.serial-1),
      wins,
      hp: 6 + Number(wins >= 3) + Number(wins >= 8),
    };
    veterans[id] = f.veterans[unit.id] ?? wins;
  });
  f.veterans = veterans;
  s.perks = source?.perks?.map((n) => Math.min(2, n)) ?? s.perks;
  s.gold = clamp(
    s.gold +
      Math.floor((source?.gold ?? 0) / 6) +
      (previous === "victory" ? 16 : previous === "treaty" ? -10 : 0) -
      war.pressure * 5,
    55,
    155,
  );
  s.supply =
    10 - travel + Number(previous === "treaty") + Number(!!returning?.works);
  s.morale = clamp(
    78 + f.relations[war.rival] * 2 - Number(previous === "defeat") * 10,
    40,
    100,
  );
  s.realm = provinceState(s, frontierMap(s));
  if (!f.works) {
    const town = s.realm.sites[war.target];
    town.unrest = clamp(town.unrest + 12, 0, 100);
    if (war.kind === 0) {
      town.damage = 2;
      town.scar = "broken";
    }
  }
  return s;
}
export function optionsFor(s) {
  const f = s.frontier,
    w = f.war;
  const open =
    !f.outcome && !f.retired && s.phase === "map" && s.day <= w.deadline;
  const supported = s.held.includes(w.target);
  // Consecutive settlements create obligations. A second immediate treaty
  // requires control of the local disputed site or a break in negotiations.
  const debt = f.history[0]?.outcome === "treaty" && !supported;
  const payment = supported ? 0 : 12;
  return {
    work: open && !f.works && s.gold >= w.price && s.supply > 1,
    supported,
    debt,
    payment,
    pact: open && !debt && (f.works || supported) && s.gold >= payment,
  };
}
function settle(s, result) {
  const f = s.frontier,
    w = f.war;
  check(!f.outcome && outcomes.includes(result), "War already settled");
  f.outcome = result;
  f[
    result === "treaty" ? "treaties" : result === "victory" ? "wins" : "losses"
  ]++;
  f.relations[w.rival] = clamp(
    f.relations[w.rival] + (result === "treaty" ? 2 : -1),
    -6,
    6,
  );
  const towns =
    s.realm?.sites.map((t) => [t.unrest, t.trust, t.damage, t.stock, t.scar]) ??
    w.towns;
  if (towns && s.realm?.convoys) {
    // Demobilization returns each outstanding shipment to its origin;
    // the next war never inherits a transport without its carrier.
    for (const c of s.realm.convoys)
      towns[c.from][3] = Math.min(9999, towns[c.from][3] + c.amount);
  }
  const key = w.sector.key;
  const projects =
    (f.regions[key]?.projects ?? 0) | (f.works ? 1 << w.kind : 0);
  // Two bits per site. Reoccupying the same sector reactivates surviving works.
  let buildings=f.regions[key]?.buildings??0;
  for(const i of s.held){
    const work=s.staff?.works[i];
    if(work)buildings=(buildings&~(3<<(2*i)))|(work<<(2*i));
  }
  f.regions[key] = {
    ...(buildings?{buildings}:{}),
    outcome: result,
    turn: f.turn,
    visits: (f.regions[key]?.visits ?? 0) + 1,
    works: !!projects,
    projects,
    rival: w.rival,
    towns,
    claims: s.held.reduce((mask, i) => mask | (1 << i), 0),
  };
  f.history.unshift({
    key,
    war: f.serial,
    outcome: result,
    rival: w.rival,
    signature: w.signature,
  });
  f.history = f.history.slice(0, 12);
  f.glory += s.fame;
  return s;
}

export async function frontierCommand(ctx) {
  const { state: s, action: a, restore, world, apply, fields } = ctx;
  const f = s.frontier;
  if (a.type === "frontier-new") {
    check(
      !a.inherit || (!f && s.phase === "victory"),
      "Complete the story to bring veterans",
    );
    const carry = a.inherit ? s : null;
    return muster(ctx, create(a.seed, carry), carry);
  }
  if (a.type === "frontier-resume" || a.type === "frontier-story") {
    check(
      !!a.state?.frontier === (a.type === "frontier-resume"),
      "Incorrect save slot",
    );
    return restore(a.state);
  }
  if (!f || a.type === "new") return apply(s, a, world, fields);
  check(!f.retired, "Expedition retired");
  if (a.type === "frontier-retire") {
    check(s.phase === "map" || f.outcome, "Finish the current battle first");
    f.retired = true;
    return s;
  }
  if (a.type === "frontier-cross") {
    check(
      f.outcome && Object.hasOwn(neighbors, a.direction),
      "Settle this war before marching",
    );
    const [dx, dz] = neighbors[a.direction],
      route = f.war.sector.borders[a.direction];
    f.x += dx;
    f.z += dz;
    f.serial++;
    f.turn += route.cost;
    return muster(ctx, f, s, route.cost);
  }
  check(!f.outcome, "Choose the next border");
  f.briefing = false;
  if (a.type === "frontier-ready") return s;
  if (a.type === "frontier-works") {
    check(optionsFor(s).work, "Works unavailable");
    s.gold -= f.war.price;
    s.supply--;
    // The town receives the grain spent by the column. A work order
    // reopens a damaged road and gives a hostile settlement time to trade.
    s.realm = provinceState(s, world);
    const town = s.realm.sites[f.war.target];
    check(town.stock < 9999, "The granary is full");
    town.stock++;
    town.book.relief++;
    town.damage = 0;
    town.repairDue = 0;
    town.trust = clamp(town.trust + 20, 0, 100);
    town.unrest = Math.max(0, town.unrest - 18);
    if (!town.roman) town.truceUntil = Math.max(town.truceUntil, s.day + 2);
    f.works = true;
    f.briefing = true;
    return s;
  }
  if (a.type === "frontier-pact") {
    const offer = optionsFor(s);
    check(offer.pact, "Treaty unavailable");
    s.gold -= offer.payment;
    f.turn++;
    return settle(s, "treaty");
  }
  check(!["advance", "retry"].includes(a.type), "Use the border roads");
  const prior = s.phase,
    day = s.day;
  const before = new Map(s.roster.map((u) => [u.id, u.wins ?? 0]));
  const result = await apply(s, a, world, fields);
  f.turn += result.day - day;
  if (prior === "battle" && result.phase === "report") {
    f.battles++;
    f.fallen += result.report.lost;
    f.veterans = Object.fromEntries(
      result.roster.map((unit) => {
        const old = before.get(unit.id) ?? 0;
        const lifetime = (f.veterans[unit.id] ?? old) + (unit.wins - old);
        unit.wins = Math.min(120, unit.wins);
        return [unit.id, lifetime];
      }),
    );
  }
  if (result.phase === "lost") return settle(result, "defeat");
  if (result.phase === "chapter" || result.phase === "victory")
    return settle(result, "victory");
  return result;
}

export function validateFrontier(s) {
  const f = s.frontier;
  check(
    f?.version === 1 &&
      point(f.x) &&
      point(f.z) &&
      integer(f.seed, 0, 0xffffffff) &&
      [
        "serial",
        "turn",
        "battles",
        "wins",
        "losses",
        "fallen",
        "glory",
        "treaties",
      ].every((k) => integer(f[k])) &&
      f.serial === 1 + f.wins + f.losses + f.treaties - Number(!!f.outcome) &&
      ["retired", "works", "briefing"].every(
        (k) => typeof f[k] === "boolean",
      ) &&
      (f.outcome === null || outcomes.includes(f.outcome)),
    "Invalid expedition",
  );
  const w = f.war;
  check(
    w?.chapter === s.chapter &&
      w.key === [f.seed, provinceKey(f.x, f.z), f.serial].join("/") &&
      w.seed === digest(f.seed, "war", provinceKey(f.x, f.z), f.serial) &&
      integer(w.rival, 0, 5) &&
      integer(w.target, 1, 5) &&
      integer(w.kind, 0, 7) &&
      integer(w.quota, 4, 5) &&
      integer(w.deadline, 7, 10) &&
      integer(w.price, 12, 42) &&
      integer(w.pressure, 0, 1) &&
      typeof w.reclaimed === "boolean" &&
      checkTowns(w.towns) &&
      w.signature === [w.kind, w.chapter, w.rival, w.target].join("/") &&
      w.chapter === w.sector.chapter &&
      JSON.stringify(w.sector) === JSON.stringify(sectorAt(f.seed, f.x, f.z)),
    "Invalid frontier geography",
  );
  check(
    f.regions &&
      typeof f.regions === "object" &&
      !Array.isArray(f.regions) &&
      Object.entries(f.regions).every(
        ([k, r]) =>
          /^-?\d{1,12}\/-?\d{1,12}$/.test(k) &&
          outcomes.includes(r?.outcome) &&
          integer(r.turn, 0, f.turn) &&
          integer(r.visits, 1, f.serial) &&
          integer(r.rival, 0, 5) &&
          integer(r.projects, 0, 255) &&
          (r.buildings===undefined || integer(r.buildings,0,4194303)) &&
          r.works === !!r.projects &&
          integer(r.claims, 1, 2047) &&
          typeof r.works === "boolean" &&
          checkTowns(r.towns),
      ) &&
      Array.isArray(f.history) &&
      f.history.length === Math.min(12, f.wins + f.losses + f.treaties) &&
      f.history.every(
        (h, i) =>
          h?.war === f.serial - Number(!f.outcome) - i &&
          Object.hasOwn(f.regions, h.key) &&
          outcomes.includes(h.outcome) &&
          integer(h.rival, 0, 5) &&
          /^[0-7]\/(?:[0-9]|1[01])\/[0-5]\/[1-5]$/.test(h.signature),
      ) &&
      f.relations?.length === factionCount &&
      f.relations.every((n) => integer(n, -6, 6)) &&
      f.veterans &&
      Object.entries(f.veterans).every(
        ([key, n]) => /^ala-\d+$/.test(key) && integer(n),
      ) &&
      (f.legacy === null ||
        (integer(f.legacy?.renown) && integer(f.legacy?.victories, 0, 120))),
    "Invalid frontier history",
  );
  check(
    (f.outcome === "victory") === ["chapter", "victory"].includes(s.phase) &&
      (f.outcome === "defeat") === (s.phase === "lost") &&
      (f.outcome !== "treaty" || s.phase === "map") &&
      (!f.outcome || f.regions[w.sector.key]?.outcome === f.outcome),
    "Invalid war resolution",
  );
  return s;
}
