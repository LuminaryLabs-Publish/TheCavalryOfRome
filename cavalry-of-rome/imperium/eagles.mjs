import { route, guardedRoad, point } from "./war.mjs";
import { standardOf } from "./logistics.mjs";
import { provinceState } from "./settlement.mjs";

// Orders and their difficulty stay pinned to the theater and province, even
// if the player opens another flag, changes stance or loads an old turn.
export const dispatchOp = {
  id: "rome.dispatch",
  version: "1",
  pure: true,
  inputs: { request: "object", book: "object" },
  outputs: { order: "object" },
  execute({ request: { chapter, i, name, variant }, book }) {
    const { marks, ...profile } = book.theaters[chapter];
    const slot = (i + variant + 9) % 10,
      goal = (slot + chapter * 3) % 10;
    const [counter, response] = book.counters[(slot * 3 + chapter) % 10];
    return {
      order: {
        ...profile,
        goal,
        counter,
        response,
        text: book.goals[goal],
        landmark: i ? marks[slot] : "Headquarters",
        name,
        key: chapter + "/" + i + "/" + variant,
      },
    };
  },
};
const ok = (condition, reason) => {
  if (!condition) throw new Error(reason);
};
export const dispatchRequest = (map, i) => ({
  chapter: map.id,
  i,
  name: map.sites[i].name,
  variant: (map.frontier?.seed ?? 0) % 10,
});
const bounded = (x, n) => Number.isSafeInteger(x) && x >= 0 && x <= n;
const standard = (s, u) => standardOf(u, s.frontier?.serial);
const rank = (s, u) => s.frontier?.veterans[u.id] ?? u.wins ?? 0;
export const qualified = (s, u) => rank(s, u) >= 3;
export const titleOf = (s, u) =>
  rank(s, u) >= 8 ? "Primus pilus" : qualified(s, u) ? "Centurion" : "Recruit";
export const officerOf = (s) =>
  s.roster.find((u) => standard(s, u) === s.staff?.legate);
export const isScouted = (s, i = s.target) => !!(s.staff?.sights & (1 << i));
export const workAt = (s, i) => s.staff?.works?.[i] ?? 0;
export const projects = ["", "Granary", "Palisade", "Infirmary"];
export const approaches = ["Center", "Left wing", "Right wing"];
export function validStaff(s) {
  const f = s.staff;
  if (f === undefined) return true;
  if (
    !f ||
    f.version !== 1 ||
    f.chapter !== s.chapter ||
    f.war !== (s.frontier?.serial ?? 0) ||
    !bounded(f.sights, 2046) ||
    f.sights & 1 ||
    !bounded(f.approach, 2) ||
    !bounded(f.captives, 24) ||
    !bounded(f.distinctions, 10) ||
    !bounded(f.pledge, 10) ||
    !bounded(f.focus, 10) ||
    !Array.isArray(f.works) ||
    f.works.length !== 11 ||
    !f.works.every((v, i) => bounded(v, 3) && (!v || s.held.includes(i))) ||
    (f.legate !== null && (!officerOf(s) || !qualified(s, officerOf(s)))) ||
    (f.approach && !isScouted(s, f.focus))
  )
    return false;
  return true;
}
export function staffFor(s) {
  return (s.staff ??= {
    version: 1,
    chapter: s.chapter,
    war: s.frontier?.serial ?? 0,
    works: Array(11).fill(0),
    sights: 0,
    legate: null,
    focus: 0,
    approach: 0,
    captives: 0,
    distinctions: 0,
    pledge: 0,
  });
}
export function restoreWorks(s) {
  const f = s.frontier;
  const mask = f?.regions[f.war.sector.key]?.buildings;
  if (!mask) return;
  for (const i of s.held) {
    const kind = (mask >>> (2 * i)) & 3;
    if (kind && !workAt(s, i)) staffFor(s).works[i] = kind;
  }
}
export function transferOffice(s, prior) {
  if (!prior?.staff?.legate) return;
  const u = s.roster.find((u) => standard(s, u) === prior.staff.legate);
  if (u && qualified(s, u)) staffFor(s).legate = prior.staff.legate;
}
export const reserveAvailable = (s, id) => {
  const unit = s.session?.battle?.battle?.units.find(
    (u) => u.id === id && u.side === "attacker",
  );
  return !!(
    unit &&
    unit.status === "ready" &&
    unit.strength > 0 &&
    unit.strength < unit.maxStrength &&
    s.session.battle.battle.turn >= 2 &&
    !s.session.relief &&
    s.supply >= 1 &&
    s.session.battle.players.attacker.command >= 1
  );
};
export function reinforce(s, id) {
  ok(reserveAvailable(s, id), "Reserve unavailable");
  const t = s.session.battle,
    u = t.battle.units.find((v) => v.id === id);
  s.supply--;
  t.players.attacker.command--;
  s.session.relief = true;
  u.strength = Math.min(u.maxStrength, u.strength + 2);
  u.morale = Math.min(100, u.morale + 12);
  u.fatigue = Math.max(0, (u.fatigue ?? 0) - 2);
}
export function staffOrder(s, a, map) {
  const f = staffFor(s),
    i = s.target;
  switch (a.type) {
    case "survey": {
      ok(
        route(s, i) === "Open" &&
          a.site === i &&
          Number.isFinite(a.range) &&
          a.range >= 0 &&
          a.range <= 6.75,
        "Scout the approach first",
      );
      f.sights |= 1 << i;
      break;
    }
    case "approach":
      ok(
        route(s, i) === "Open" && isScouted(s) && bounded(a.lane, 2),
        "Approach unavailable",
      );
      f.focus = i;
      f.approach = a.lane;
      break;
    case "pledge":
      ok(route(s, i) === "Open", "No open road");
      f.pledge = f.pledge === i ? 0 : i;
      break;
    case "appoint": {
      const u = s.roster.find((v) => v.id === a.id);
      ok(u && qualified(s, u), "Three victories required");
      f.legate = f.legate === standard(s, u) ? null : standard(s, u);
      break;
    }
    case "exchange":
      ok(
        f.captives > 0 && ["release", "exchange"].includes(a.choice),
        "No prisoners awaiting terms",
      );
      if (a.choice === "release") {
        ok(s.morale < 100, "Morale is full");
        s.morale = Math.min(100, s.morale + 6);
      } else {
        const u = s.roster
          .filter((x) => x.hp < 6 + Number(x.wins >= 3) + Number(x.wins >= 8))
          .sort((a, b) => a.hp - b.hp)[0];
        ok(u, "No injured formation");
        u.hp++;
      }
      f.captives--;
      break;
    case "build": {
      ok(
        s.held.includes(a.i) &&
          !workAt(s, a.i) &&
          [1, 2, 3].includes(a.kind) &&
          s.gold >= 24,
        "Construction unavailable",
      );
      const r = (s.realm ??= provinceState(s, map));
      const t = r.sites[a.i];
      ok(t.damage === 0, "Repair the road first");
      s.gold -= 24;
      f.works[a.i] = a.kind;
      t.trust = Math.min(100, t.trust + 6);
      break;
    }
    default:
      throw Error("Unknown headquarters order");
  }
}
export function supportDawn(s) {
  if (!s.staff || !s.realm) return;
  // A town contributes once per dawn only if its road is intact.
  for (const [i, v] of s.staff.works.entries()) {
    const t = s.realm.sites[i];
    if (!t || t.damage || !v || !t.roman) continue;
    if (v === 1 && t.stock < 9999 && t.book.crop < 9999) {
      t.stock++;
      t.book.crop++;
    }
    if (v === 2) {
      t.unrest = Math.max(0, t.unrest - 5);
      t.patrolUntil = Math.max(t.patrolUntil, s.day + 1);
    }
    if (v === 3) {
      const veteran = s.roster
        .filter((x) => x.hp < 6 + Number(x.wins >= 3) + Number(x.wins >= 8))
        .sort((a, b) => a.hp - b.hp)[0];
      if (veteran) {
        veteran.hp++;
        const deployed = s.session?.battle.battle.units.find(
          (u) => u.id === veteran.id,
        );
        if (deployed) deployed.strength = veteran.hp;
      }
    }
  }
}
export function deployStaff(s) {
  const f = s.staff;
  if (!f) return;
  const t = s.session.battle,
    units = t.battle.units.filter((u) => u.side === "attacker");
  const officer = officerOf(s);
  if (officer) {
    const u = units.find((a) => a.id === officer.id);
    u.morale = Math.min(100, u.morale + 12);
    if (u.type === "heavy")
      t.players.attacker.momentum = Math.min(
        4,
        t.players.attacker.momentum + 1,
      );
    if (u.type === "medium")
      for (const a of units) a.morale = Math.min(100, a.morale + 5);
    if (u.type === "light")
      t.players.attacker.supply = Math.min(6, t.players.attacker.supply + 1);
  }
  if (f.focus === s.target && f.approach && isScouted(s)) {
    // Permute only the prevalidated occupied deployment cells. The shared
    // hex engine still owns movement, line of sight, charge and counterattack.
    const order = f.approach === 1 ? 1 : -1;
    const slots = units
      .map(({ q, r }) => ({ q, r }))
      .sort((a, b) => order * (point(a)[0] - point(b)[0]));
    const wing = units
      .slice()
      .sort((a, b) => Number(b.type === "heavy") - Number(a.type === "heavy"));
    wing.forEach((u, j) => Object.assign(u, slots[j]));
    s.session.wing = f.approach;
  }
  if (f.pledge === s.target) s.session.writ = true;
  f.pledge = f.approach = f.focus = 0;
}
export function recordFeats(session, events) {
  if (!session.writ) return;
  const b = session.battle.battle;
  for (const e of events) {
    if (e.side !== "attacker") continue;
    if (e.type === "doctrine-played") session.doctrine = true;
    if (e.type !== "unit-attacked") continue;
    if (e.damage >= 3) session.impact = true;
    if (e.charge && e.damage > 0) session.charged = true;
    const altitude = (id) => {
      const z = b.units.find((v) => v.id === id);
      return b.land?.cells.find((c) => c.r === z?.r && c.q === z?.q)?.h ?? 0;
    };
    if (altitude(e.attackerId) > altitude(e.defenderId)) session.crest = true;
  }
}
export function honor(s, order, b, t, win, lost) {
  if (!win || !s.session.writ || !order) return false;
  const living = b.units.filter(
    (u) => u.side === "attacker" && u.status === "ready" && u.strength,
  );

  return [
    !!s.session.charged,
    b.turn <= 5,
    living.every((u) => u.morale >= 50),
    t.players.attacker.supply >= 2,
    living.some((u) => point(u)[0] < 0) && living.some((u) => point(u)[0] > 0),
    !!s.session.doctrine,
    living.length >= Math.min(3, s.roster.length + lost),
    !!s.session.crest,
    t.players.attacker.momentum > 0,
    !!s.session.impact,
  ][order.goal];
}
export function settleStaff(s, board, earned) {
  if (s.report.win) restoreWorks(s);
  const taken = s.report.win
    ? board.units.filter((u) => u.side === "defender" && u.status === "routed")
        .length
    : 0;
  if (s.staff?.legate && !officerOf(s)) s.staff.legate = null;
  if (taken) {
    const f = staffFor(s);
    s.report.captives = Math.min(24 - f.captives, taken);
    f.captives += s.report.captives;
  }
  if (earned) {
    staffFor(s).distinctions++;
    s.fame += 18;
    s.report.citation = true;
  }
}
export function intelligence(s, map, land) {
  const p = map.sites[s.target];
  const extra =
    Number(guardedRoad(s) === s.target) + Number(s.difficulty === "veteran");
  const grades = land?.routes?.ranks;
  return {
    foes: p.foes + extra,
    reserve: guardedRoad(s) === s.target,
    spans: land?.routes?.spans ?? 0,
    high: grades
      ? ["left", "center", "right"][grades.indexOf(Math.max(...grades))]
      : "center",
  };
}
