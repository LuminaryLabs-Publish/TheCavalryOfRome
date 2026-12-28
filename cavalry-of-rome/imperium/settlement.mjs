// A town owns its grain until a cart leaves. The cart owns it until an
// arrival, diversion or raid. Only explicit orders exchange army resources.
const bound = (n, max = 100) => Math.min(max, Math.max(0, n));
const count = (x, max = 100) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const check = (ok, reason) => {
  if (!ok) throw new Error(reason);
};
const warId = (s) => s.frontier?.serial ?? null;
const journal = (realm, i, event) => {
  realm.log.unshift({ day: realm.day, i, event });
  realm.log.length = Math.min(realm.log.length, 16);
};
// The rival targets a particular trade, and commits raiders at a cadence
// tied to local geography. Under-supported towns consume their reserves.
const agenda = [
  ["Raiders want the grain roads. Garrisons need food.", 3, 4],
  ["Hanno is starving harbor markets. Ferrymen protect trade.", 5, 5],
  ["Virius raids the mines. Smithies must feed extra hands.", 1, 3],
  ["Snow isolates the signal towers. Patrols can guide carts.", 4, 5],
  ["Refugees crowd the temples. Elders accept cheaper truces.", 2, 4],
  ["Armin hunts bridge guards. Repair crews need timber.", 3, 3],
  ["Duras needs iron. Smiths can equip road crews cheaply.", 1, 5],
  ["Kotys is stripping the quays. Boatmen can escort shipments.", 5, 3],
  ["Mithra presses the watchtowers. Scouts extend patrols.", 4, 4],
  ["Samas controls the wells. Villages need extra water.", 0, 6],
  ["Winter ships draw grain from the farms. Carts carry more.", 0, 3],
  ["Cassian wants the shrines. Tribute costs less in trusted towns.", 2, 4],
].map(([motive, need, hazard]) => ({ motive, need, hazard }));
export const provincePolicy = (s) => agenda[s.chapter] ?? agenda[0];
const farm = (v) => v.kind === 0;
const demand = (t) => Math.ceil(t.households / 12);

const guarded = (t, day) => t.patrolUntil >= day;
const pact = (t, day) => t.truceUntil >= day;
const friendly = (t, day) => t.roman || pact(t, day);
const mayTrade = (a, b, day) => a.roman === b.roman || (friendly(a, day) && friendly(b, day));
const needs = (v, t, policy) => demand(t) + Number(v.kind === policy.need);
const ledger = (open) => ({
  open,
  crop: 0,
  arrivals: 0,
  relief: 0,
  use: 0,
  loss: 0,
  sent: 0,
  requisition: 0,
});
const balanced = (t, l = t.book) =>
  l &&
  t.stock === l.open + l.crop + l.arrivals + l.relief - l.use - l.loss - l.sent - l.requisition;

function found(s, map) {
  return {
    version: 1,
    chapter: s.chapter,
    war: warId(s),
    day: s.day,
    decree: null,
    escort: false,
    log: [],
    history: [],
    convoys: [],
    sites: map.sites.map((v) => {
      const households = 18 + ((s.chapter * 5 + v.i * 7) % 17);
      const roman = s.held.includes(v.i);
      const [unrest, trust, damage, stock, scar = null] = s.frontier?.war?.towns?.[v.i] ?? [
        roman ? 6 : 18 + v.foes * 2,
        roman ? 75 : 38,
        0,
        farm(v) ? 9 : v.i === 0 ? 8 : 2 + (v.i % 3),
      ];
      return {
        i: v.i,
        roman,
        households,
        labor: Math.floor(households / 3),
        stock,
        book: ledger(stock),
        trust,
        unrest,
        damage,
        scar,
        truceUntil: 0,
        patrolUntil: 0,
        repairDue: 0,
      };
    }),
  };
}
export function provinceState(s, map) {
  return s.realm ?? found(s, map);
}

const events = [
  "repair",
  "patrol",
  "pact",
  "relief",
  "purchase",
  "repaired",
  "raided",
  "broken",
  "occupied",
  "repulsed",
  "delayed",
  "diverted",
  "returned",
  "delivered",
  "intercepted",
  "expired",
];
function validTown(t, i, held) {
  return (
    t?.i === i &&
    t.roman === held.includes(i) &&
    count(t.households, 60) &&
    t.households > 0 &&
    count(t.labor, t.households) &&
    count(t.trust) &&
    count(t.unrest) &&
    count(t.damage, 3) &&
    count(t.stock, 9999) &&
    [null, "raid", "battle", "broken"].includes(t.scar) &&
    [t.patrolUntil, t.truceUntil, t.repairDue].every((d) => count(d, 50)) &&
    Object.keys(ledger(0)).every((k) => count(t.book?.[k], 9999)) &&
    balanced(t)
  );
}
export function validRealm(s) {
  const r = s.realm;
  if (r === undefined) return true; // Saves before towns existed.
  if (
    !r ||
    r.version !== 1 ||
    r.chapter !== s.chapter ||
    r.war !== warId(s) ||
    r.day !== s.day ||
    !Array.isArray(r.sites) ||
    r.sites.length !== 11 ||
    !r.sites.every((t, i) => validTown(t, i, s.held)) ||
    typeof r.escort !== "boolean" ||
    (r.decree !== null &&
      !["patrol", "repair", "pact", "relief", "purchase"].includes(r.decree)) ||
    !Array.isArray(r.log) ||
    r.log.length > 16 ||
    !r.log.every((x) => count(x?.i, 10) && count(x.day, r.day) && events.includes(x.event)) ||
    !Array.isArray(r.history) ||
    r.history.length > 12 ||
    !r.history.every(
      (h) =>
        count(h?.chapter, 11) &&
        count(h.trust) &&
        count(h.held, 11) &&
        count(h.treaties, 11) &&
        count(h.scars, 11),
    ) ||
    !Array.isArray(r.convoys) ||
    r.convoys.length > 22
  )
    return false;
  const seen = new Set();
  const shipped = Array(11).fill(0);
  for (const c of r.convoys) {
    if (
      !count(c?.from, 10) ||
      !count(c.to, 10) ||
      c.from === c.to ||
      !count(c.amount, 3) ||
      !c.amount ||
      !count(c.depart, r.day) ||
      !c.depart ||
      r.day - c.depart > 1 ||
      typeof c.guarded !== "boolean"
    )
      return false;
    const id = c.depart * 11 + c.from;
    if (seen.has(id)) return false;
    seen.add(id);
    if (c.depart === r.day) shipped[c.from] += c.amount;
  }
  return r.sites.every((t) => shipped[t.i] === t.book.sent);
}

// The same prices and conditions feed the command preview and execution.
// Every order is a commitment until the next strategic day.
export function provinceOrders(s, map, i, realm = provinceState(s, map)) {
  const t = realm.sites[i],
    day = s.day;
  const chapter = realm.chapter;
  const patrolDays = chapter === 8 ? 3 : 2;
  const options = [];
  function add(order, name, detail, condition, gold = 0, supply = 0) {
    options.push({
      order,
      name,
      detail,
      gold,
      supply,
      allowed: !!(
        condition &&
        s.phase === "map" &&
        !realm.decree &&
        gold <= s.gold &&
        supply <= s.supply
      ),
    });
  }
  if (!t.roman) {
    if (map.sites[i].links.some((n) => realm.sites[n].roman) && !pact(t, day))
      add(
        "pact",
        "Offer safe passage",
        "Open trade for 3 days. Attacking costs 5 morale.",
        true,
        chapter === 4 ? 4 : 7,
      );
    return options;
  }
  if (t.damage && !t.repairDue)
    add(
      "repair",
      "Mend the road",
      "Reopen the road at dawn.",
      true,
      chapter === 6 ? 6 : chapter === 5 ? 11 : 9,
    );
  if (!guarded(t, day) && !realm.escort)
    add(
      "patrol",
      "Post riders",
      "Guard carts for " + patrolDays + " days. Next march opens with 1 less Command.",
      s.roster.some((u) => u.type === "heavy" && u.hp > 0),
      0,
      1,
    );
  add(
    "relief",
    "Send relief",
    "Give 3 measures of grain. Restore 12 trust.",
    t.stock <= 9996,
    0,
    1,
  );
  const buy = Math.min(2, 20 - s.supply);
  const cost =
    (chapter === 11 && t.trust >= 65 ? 2 : 4) +
    Math.floor(t.unrest / 20) +
    t.damage +
    Number(t.trust < 40) * 2;
  add(
    "purchase",
    "Buy provisions",
    buy ? "Gain " + buy + " supply from local surplus." : "Army stores full.",
    buy &&
      t.stock >= needs(map.sites[i], t, provincePolicy(realm)) + buy &&
      (t.damage < 2 || guarded(t, day)),
    cost * buy,
  );
  return options;
}

function giveOrder(r, turn, delta) {
  const { order, i, day } = turn.order,
    t = r.sites[i];
  check(turn.phase === "map" && day === r.day && count(i, 10), "Stale province order");
  const offer = provinceOrders(turn, turn.map, i, r).find((o) => o.order === order);
  check(offer?.allowed, "Province order unavailable");
  delta.gold -= offer.gold;
  delta.supply -= offer.supply;
  r.decree = order;
  if (order === "patrol") {
    t.patrolUntil = day + (r.chapter === 8 ? 3 : 2);
    r.escort = true;
    t.unrest = bound(t.unrest - 10);
  } else if (order === "repair") {
    t.repairDue = day + 1;
  } else if (order === "pact") {
    t.truceUntil = day + 3;
    t.trust = bound(t.trust + 10);
  } else if (order === "relief") {
    t.stock += 3;
    t.book.relief += 3;
    t.trust = bound(t.trust + 12);
    t.unrest = bound(t.unrest - 18);
  } else if (order === "purchase") {
    delta.supply = Math.min(2, 20 - turn.supply);
    t.stock -= delta.supply;
    t.book.requisition += delta.supply;
  }
  journal(r, i, order);
}

function steward({ turn }) {
  const r = structuredClone(turn.realm);
  const delta = { gold: 0, supply: 0, command: 0, morale: 0 };
  if (turn.order) giveOrder(r, turn, delta);
  if (turn.arrival) {
    const t = r.sites[turn.arrival.target];
    check(!t.roman, "Province already taken");
    t.roman = turn.arrival.win;
    t.damage = Math.min(3, t.damage + 1 + Number(!t.roman || turn.arrival.lost > 0));
    t.scar ??= "battle";
    t.trust = bound(t.trust + (t.roman && !turn.arrival.lost ? 7 : -10));
    t.unrest = bound(t.unrest + (t.roman ? 8 : 18));
    t.truceUntil = 0;
    if (t.roman) {
      // The occupying garrison redirects outgoing shipments onto a friendly
      // road. Cargo already taken from the village must not be debited again.
      const road = turn.map.sites[t.i].links.find((i) => r.sites[i].roman);
      const cart = r.convoys.find((c) => c.from === t.i && c.depart === r.day);
      if (road !== undefined && cart && !mayTrade(t, r.sites[cart.to], r.day)) {
        cart.to = road;
        journal(r, t.i, "diverted");
      } else if (road !== undefined && !cart && t.stock > demand(t)) {
        const amount = Math.min(2, t.stock - demand(t));
        t.stock -= amount;
        t.book.sent += amount;
        r.convoys.push({ from: t.i, to: road, amount, depart: r.day, guarded: false });
      }
    }
    journal(r, t.i, t.roman ? "occupied" : "repulsed");
  }
  if (turn.march) {
    if (r.escort) {
      delta.command = -1;
      r.escort = false;
    }
    const t = r.sites[turn.target];
    if (pact(t, r.day)) {
      delta.morale = -5;
      t.truceUntil = 0;
      t.trust = bound(t.trust - 25);
      t.unrest = bound(t.unrest + 20);
      t.scar = "broken";
      journal(r, t.i, "broken");
    }
  }
  const mended = [];
  if (turn.tick) {
    check(turn.day === r.day + 1, "Invalid province day");
    r.day = turn.day;
    r.decree = null;
    for (const t of r.sites) {
      t.book = ledger(t.stock);
      if (t.truceUntil && !pact(t, r.day)) {
        t.truceUntil = 0;
        journal(r, t.i, "expired");
      }
      if (t.repairDue && t.repairDue <= r.day) {
        mended.push(t.i);
        t.repairDue = 0;
        t.damage = 0;
        t.trust = bound(t.trust + 6);
        journal(r, t.i, "repaired");
      }
    }
  }
  return { district: { r, delta, mended, map: turn.map, tick: turn.tick } };
}

function receive(r, c, to, event) {
  const t = r.sites[to];
  t.stock += c.amount;
  t.book.arrivals += c.amount;
  journal(r, to, event);
}
function deliveries(r, map) {
  const waiting = [];
  for (const c of r.convoys) {
    const a = r.sites[c.from],
      b = r.sites[c.to];
    const protectedRoad = c.guarded || guarded(a, r.day) || guarded(b, r.day);
    if (!mayTrade(a, b, r.day)) {
      if (pact(a, r.day) || pact(b, r.day)) receive(r, c, c.from, "returned");
      else {
        // Cargo captured on a changed border is counted among the losses.
        b.book.arrivals += c.amount;
        b.book.loss += c.amount;
        journal(r, b.i, "intercepted");
      }
    } else if (!protectedRoad && (a.damage || b.damage)) {
      if (c.depart === r.day - 1) {
        waiting.push(c);
        journal(r, b.i, "delayed");
      } else {
        // Retry once, then divert to the nearest friendly, clear branch.
        const alternate = map.sites[a.i].links
          .map((i) => r.sites[i])
          .filter((t) => t.i !== b.i && !t.damage && mayTrade(a, t, r.day))
          .sort((x, y) => x.stock - y.stock || x.i - y.i)[0];
        receive(r, c, alternate?.i ?? c.from, alternate ? "diverted" : "returned");
      }
    } else receive(r, c, c.to, "delivered");
  }
  r.convoys = waiting;
}
function harvest(r, map, mended) {
  const policy = provincePolicy(r);
  for (const t of r.sites) {
    const v = map.sites[t.i],
      l = t.book;
    const demandToday = needs(v, t, policy);
    const shield = guarded(t, r.day) || pact(t, r.day) || mended.includes(t.i);
    const exposed = v.links.some((i) => !mayTrade(t, r.sites[i], r.day));
    const raid =
      exposed &&
      !shield &&
      t.i !== 0 &&
      (t.unrest >= 60 || (r.day + t.i) % policy.hazard === 0);
    if (raid) {
      const seized = Math.min(t.stock, 2);
      l.loss += seized;
      t.stock -= seized;
      t.damage = Math.min(3, t.damage + 1);
      t.scar ??= "raid";
      journal(r, t.i, "raided");
    }
    t.labor = Math.max(1, Math.floor(t.households / 3) - Math.floor(t.unrest / 20) - t.damage);
    l.crop = Math.max(
      0,
      Math.floor(t.labor / 4) + (farm(v) ? 4 : v.kind === 5 ? 2 : 0) + Number(t.trust > 70),
    );
    t.stock += l.crop;
    l.use = Math.min(t.stock, demandToday);
    t.stock -= l.use;
    const hungry = demandToday - l.use;
    t.unrest = bound(
      t.unrest +
        (hungry ? 8 * hungry : -3) +
        (raid ? 9 : 0) -
        (shield ? 6 : 0) -
        Number(v.kind === 2) * 2,
    );
    t.trust = bound(t.trust + (hungry ? -7 : 1) + (shield ? 3 : 0) - (raid ? 4 : 0));
  }
}
function dispatch(r, map) {
  const policy = provincePolicy(r);
  const available = (t) => t.stock - needs(map.sites[t.i], t, policy);
  const priority = (t) => available(t) - Number(map.sites[t.i].kind === policy.need);
  const destinations = new Set(r.convoys.map((c) => c.to));
  // Route to the hungriest reachable neighbor. Sort ties by stable site ID,
  // never scene order or camera position. Leave one day's food at home.
  for (const a of r.sites) {
    const spare = available(a);
    if (spare < 1) continue;
    // The first dawn of a truce reserves one outbound wagon for Rome,
    // provided the signatory can still feed its own households.
    const tribute = (b) => a.truceUntil === r.day + 2 && b.roman;
    const options = map.sites[a.i].links
      .map((i) => r.sites[i])
      .filter(
        (b) =>
          !destinations.has(b.i) &&
          mayTrade(a, b, r.day) &&
          (tribute(b) || available(b) < 1 || (farm(map.sites[a.i]) && available(b) < 3)),
      )
      .sort(
        (x, y) =>
          Number(tribute(y)) - Number(tribute(x)) ||
          priority(x) - priority(y) ||
          x.damage - y.damage ||
          x.i - y.i,
      );
    const b = options[0];
    if (!b) continue;
    const capacity = r.chapter === 10 || a.labor >= 6 ? 3 : 2;
    const amount = Math.min(capacity, spare);
    const boat = (r.chapter === 1 || r.chapter === 7) && map.sites[a.i].kind === 5;
    a.stock -= amount;
    a.book.sent += amount;
    destinations.add(b.i);
    r.convoys.push({
      from: a.i,
      to: b.i,
      amount,
      depart: r.day,
      guarded:
        boat || guarded(a, r.day) || guarded(b, r.day) || pact(a, r.day) || pact(b, r.day),
    });
  }
}
const total = (r) =>
  r.sites.reduce((sum, t) => sum + t.stock, 0) +
  r.convoys.reduce((sum, c) => sum + c.amount, 0);
function caravans({ district }) {
  const copy = structuredClone(district);
  const { r, map, tick } = copy;
  copy.opening = total(r);
  if (tick) {
    deliveries(r, map);
    harvest(r, map, copy.mended);
    dispatch(r, map);
    if (!r.sites.some((t) => guarded(t, r.day))) r.escort = false;
  }
  // Long-lived settlements have finite granaries. Book spoilage explicitly
  // so a full storehouse can neither overflow the save nor silently lose food.
  for (const t of r.sites) {
    if (t.stock > 9999) {
      t.book.loss += t.stock - 9999;
      t.stock = 9999;
    }
  }
  return { district: copy };
}
function balance({ district }) {
  const { r, delta, tick, opening, map } = district;
  let expected = opening;
  for (const t of r.sites) {
    check(balanced(t) && t.stock >= 0, "Unbalanced town stores");
    if (tick) expected += t.book.crop - t.book.use - t.book.loss;
  }
  check(
    r.convoys.every((c) => map.sites[c.from].links.includes(c.to)),
    "Convoy left the road network",
  );
  check(total(r) === expected, "Shipment accounting mismatch");
  return { result: { realm: r, delta } };
}

const pure = (name, input, output, execute) => ({
  id: "rome." + name,
  version: "1",
  pure: true,
  inputs: { [input]: "object" },
  outputs: { [output]: "object" },
  execute,
});
export const settlementOps = [
  pure("steward", "turn", "district", steward),
  pure("caravans", "district", "district", caravans),
  pure("balance", "district", "result", balance),
];
function archive(r) {
  const held = r.sites.filter((t) => t.roman);
  return {
    chapter: r.chapter,
    held: held.length,
    trust: Math.round(held.reduce((sum, t) => sum + t.trust, 0) / held.length),
    scars: r.sites.filter((t) => t.scar).length,
    treaties: r.sites.filter((t) => pact(t, r.day)).length,
  };
}

// Run exactly once, inside the same cloned candidate as the campaign order.
// Rule-only callers may omit the Sequence and use its identical pure steps.
export async function updateRealm(prior, next, a, map, sequence) {
  if (a.type === "new" || a.type?.startsWith("frontier-") || warId(prior) !== warId(next))
    return;
  if (a.type === "retry" || next.chapter !== prior.chapter) {
    if (prior.realm && !next.frontier) {
      const history = prior.realm.history.slice();
      if (next.chapter !== prior.chapter) history.push(archive(prior.realm));
      // Do not carry failed chapter effects into the retry.
      if (history.length) {
        const { mapFor } = await import("./war.mjs");
        next.realm = found(next, mapFor(next.chapter));
        next.realm.history = history.slice(-12);
      } else delete next.realm;
    }
    return;
  }
  const order = a.type === "province" ? a : null;
  const arrival = prior.phase === "battle" && next.phase === "report" ? next.report : null;
  const tick = prior.phase === "map" && next.day > prior.day;
  if (!order && !arrival && !tick) return;
  check(!order || !(prior.frontier?.retired || prior.frontier?.outcome), "This war has ended");
  const turn = {
    realm: provinceState(prior, map),
    map: { sites: map.sites.map(({ i, kind, links }) => ({ i, kind, links })) },
    day: next.day,
    phase: prior.phase,
    march: tick && a.type === "march",
    tick,
    order,
    target: prior.target,
    gold: prior.gold,
    supply: prior.supply,
    roster: prior.roster,
    arrival: arrival && {
      target: arrival.target,
      win: arrival.win,
      lost: arrival.lost,
    },
  };
  // A blockade advances two dawns. Spend each army order only on the first.
  const run = async (item) =>
    sequence ? sequence.run({ turn: item }) : balance(caravans(steward({ turn: item })));
  const firstDay = tick ? prior.day + 1 : prior.day;
  const {
    result: { realm, delta },
  } = await run({ ...turn, day: firstDay });
  next.realm = realm;
  for (let day = firstDay + 1; day <= next.day; day++) {
    const { result } = await run({
      ...turn,
      realm: next.realm,
      day,
      march: false,
      order: null,
      arrival: null,
    });
    next.realm = result.realm;
  }
  next.gold += delta.gold;
  next.supply += delta.supply;
  next.morale = bound(next.morale + delta.morale);
  if (delta.command) {
    const p = next.session.battle.players.attacker;
    p.command = bound(p.command + delta.command, 6);
  }
  check(validRealm(next), "Invalid settlement update");
}
export function settlementActivity(s, map) {
  const r = provinceState(s, map);
  return {
    convoys: r.convoys.map((c) => ({
      ...c,
      guarded: c.guarded || guarded(r.sites[c.from], r.day) || guarded(r.sites[c.to], r.day),
    })),
    sites: r.sites.map((t) => ({
      i: t.i,
      damage: t.damage,
      patrol: guarded(t, r.day),
      unrest: t.unrest,
      trust: t.trust,
      truce: pact(t, r.day),
      shortage: t.stock < needs(map.sites[t.i], t, provincePolicy(r)),
      scar: t.scar,
    })),
  };
}
