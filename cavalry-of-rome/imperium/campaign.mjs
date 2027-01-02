import {isScouted,dispatchOp,dispatchRequest,validStaff,staffOrder,deployStaff,reinforce,settleStaff,honor,supportDawn,transferOffice,recordFeats} from "./eagles.mjs";
import {sectorAt} from "./frontier-map.mjs";
import { rideOps } from "./riding.mjs";
import {frontierOps,frontierCommand,frontierMap,validateFrontier} from "./frontier.mjs";
import {logisticsOps,validHistory,standardOf,validStandard} from "./logistics.mjs";
import { settlementOps, updateRealm, validRealm } from "./settlement.mjs";
import { militaryOps, military, validMilitary } from "./maneuver.mjs";
import { landscapeOp, validLand } from "./landscape.mjs";
import {
  chooseCouncil,
  deployCouncil,
  rewardCouncil,
  validCouncils,
} from "./council.mjs";
import { commander, savedGrain } from "./orders.mjs";
import { mission, guardedRoad, theaterOrder } from "./war.mjs";
import { createEngine, defineDomainServiceKit } from "../vendor/runtime.mjs";
import {
  theaters,
  mapFor,
  encounter,
  route,
  prices,
  ranks,
  names,
} from "./war.mjs";
import {
  startCampaignBattle,
  actCampaign,
  isValidCampaignModel,
} from "../multiplayer/campaign-session.mjs";
import {
  reachableHexes,
  attackableUnits,
  attackPreview,
  hexDistance,
  UNIT_STATS,
} from "../tactical/hex-combat.mjs";
import {
  dispatchMultiplayerAction,
  DOCTRINE_DEFS,
} from "../multiplayer/turn-rules.mjs";
const clone = structuredClone;
const check = (ok, why) => {
  if (!ok) throw Error(why);
};
export const alive = (u) => u.strength > 0 && u.status === "ready";
export const capacity = (u) => 6 + Number(u.wins >= 3) + Number(u.wins >= 8);
const opening = ["heavy", "medium", "light", "medium"];
const levy = (s, type) =>
  s.roster.push({ type, wins: 0, hp: 6, id: "ala-" + ++s.serial });
function begin(difficulty = "normal", chapter = 0) {
  check(["normal", "veteran"].includes(difficulty), "Invalid difficulty");
  const s = {
    version: 1,
    chapter,
    phase: "map",
    held: [0],
    difficulty,
    serial: 0,
    gold: difficulty === "normal" ? 90 : 62,
    supply: 7,
    day: 1,
    morale: 78,
    stance: 0,
    roster: [],
    target: 1,
    session: null,
    model: null,
    record: [],
    report: null,
    perks: [0, 0, 0],
    fame: 0,
  };
  opening.forEach((t) => levy(s, t));
  return s;
}
const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
function validReport(r) {
  return (
    !!r &&
    integer(r.chapter, 0, 11) &&
    integer(r.target, 1, 10) &&
    integer(r.day, 1, 19) &&
    integer(r.rounds, 1, 21) &&
    integer(r.lost, 0, 8) &&
    integer(r.gold, 0, 500) &&
    ["cover", "escort", "orderEarned"].every(
      (k) => r[k] === undefined || typeof r[k] === "boolean",
    ) &&
    (r.councilEffect === undefined ||
      (typeof r.councilEffect === "string" &&
        /^(?:Stores full|At full strength|\+\d{1,2} (?:supply|strength|denarii))$/.test(
          r.councilEffect,
        ))) &&
    typeof r.win === "boolean"
  );
}
export function validate(s) {
  check(
    s?.version === 1 &&
      integer(s.chapter, 0, theaters.length - 1) &&
      ["map", "battle", "report", "chapter", "lost", "victory"].includes(
        s.phase,
      ),
    "Invalid campaign",
  );
  check(
    Array.isArray(s.held) &&
      s.held[0] === 0 &&
      s.held.every((i) => integer(i, 0, 10)) &&
      new Set(s.held).size === s.held.length,
    "Invalid territories",
  );
  check(
    integer(s.target, 0, 10) &&
      integer(s.stance, 0, 2) &&
      integer(s.gold, 0, 1e6) &&
      integer(s.supply, 0, 20) &&
      integer(s.morale, 0, 100) &&
      integer(s.day, 1, 40) &&
      integer(s.serial, 4, 1e6) &&
      s.roster.every((u) => Number(u.id.split("-")[1]) <= s.serial) &&
      integer(s.fame, 0, 1e6),
    "Invalid stores",
  );
  check(
    ["normal", "veteran"].includes(s.difficulty) &&
      validCouncils(s) &&
      Array.isArray(s.record) &&
      s.perks.length === 3 &&
      s.perks.every((n) => integer(n, 0, 12)),
    "Invalid history",
  );
  check(
    (!s.model || isValidCampaignModel(s.model)) &&
      s.roster.length <= 8 &&
      s.roster.every(
        (u) =>
          ranks.includes(u.type) &&
          (u.standard===undefined || validStandard(u.standard)) &&
          integer(u.wins ?? 0, 0, 120) &&
          integer(u.hp, 1, capacity(u)) &&
          /^ala-\d+$/.test(u.id),
      ) &&
      new Set(s.roster.map((u) => u.id)).size === s.roster.length &&
      new Set(s.roster.map(u=>standardOf(u,s.frontier?.serial))).size === s.roster.length,
    "Invalid formations",
  );
  check(
    s.record.every(validReport) &&
      (s.phase !== "report" ||
        (validReport(s.report) &&
          s.report.chapter === s.chapter &&
          s.report.target === s.target &&
          (s.report.objective == null ||
            s.report.objective === objectiveText(s)) &&
          (s.report.events === undefined ||
            (Array.isArray(s.report.events) &&
              s.report.events.length <= 160)))),
    "Invalid reports",
  );
  check(
    !["chapter", "victory"].includes(s.phase) ||
      (s.held.includes(10) && (s.phase === "victory") === (s.chapter === 11)),
    "Invalid chapter boundary",
  );
  if(s.frontier) validateFrontier(s);
  check(validStaff(s) && [s.session?.writ,s.session?.relief,s.session?.crest,s.session?.doctrine,s.session?.charged,s.session?.impact].every(v=>v===undefined||typeof v==="boolean") &&
    (s.session?.wing===undefined||[1,2].includes(s.session.wing)) &&
    s.record.every(r=>(r.citation===undefined||r.citation===true)&&(r.captives===undefined||integer(r.captives,0,24))),"Invalid staff orders");
  check(validHistory(s.history),"Invalid campaign chronicle");
  check(validRealm(s),"Invalid provincial records");
  check(validMilitary(s),"Invalid military state");
  check(!!s.session === (s.phase === "battle"), "Invalid encounter");
  if (s.session) {
    const t = s.session.battle,
      b = t.battle;
    check(
      isValidCampaignModel(s.session.model) &&
        (s.session.edition === undefined ||
          (s.session.edition === 2 &&
            t.tactic === commander(s.chapter) &&
            t.ferriesCut === (s.chapter === 7 && theaterOrder(s).complete) &&
            (s.session.cover === undefined ||
              (s.chapter === 8 && s.session.cover === true)))) &&
        b.phase === "attacker" &&
        !b.outcome &&
        b.radius === 4 &&
        integer(b.turn, 1, 20) &&
        route(s, s.target) === "Open",
      "Invalid battle",
    );
    const initial = encounter({
      ...s,
      reinforced: s.session.reinforced ?? false,
      legacy: !s.session.edition,
    }).board;
    check(
      validLand(b.land,s,b.features) &&
      JSON.stringify(b.features) === JSON.stringify(initial.featureCells) &&
        JSON.stringify(b.blockedCells) === JSON.stringify(initial.blockedCells),
      "Invalid board",
    );
    const used = new Set();
    check(
      b.units.length === initial.cells.length &&
        b.units.every((u, i) => {
          const a = initial.cells[i],
            k = u.q + "," + u.r;
          if (alive(u)) {
            if (used.has(k) || b.blockedCells.includes(k)) return false;
            used.add(k);
          }
          return (
            a.unitId === u.id &&
            a.label === u.label &&
            ["ready", "routed", "destroyed"].includes(u.status) &&
            a.unitType === u.type &&
            a.side === u.side &&
            integer(u.q, -4, 4) &&
            integer(u.r, -4, 4) &&
            Math.abs(u.q + u.r) <= 4 &&
            u.maxStrength ===
              (u.side === "attacker"
                ? capacity(s.roster.find((v) => v.id === u.id))
                : 6) &&
            integer(u.strength, 0, u.maxStrength) &&
            integer(u.morale, 0, 100)
          );
        }),
      "Invalid positions",
    );
    check(
      t.players.attacker &&
        t.players.defender &&
        b.units.some((u) => alive(u) && u.side === "attacker") &&
        b.units.some((u) => alive(u) && u.side === "defender"),
      "Missing army",
    );
    check(
      Array.isArray(t.events) &&
        t.events.every(
          (e) =>
            (e.damage === undefined || integer(e.damage, 0, 6)) &&
            (e.type !== "doctrine-played" ||
              Object.hasOwn(DOCTRINE_DEFS, e.cardType)),
        ),
      "Invalid event log",
    );
    for (const p of Object.values(t.players))
      check(
        integer(p.command, 0, 6) &&
          integer(p.supply, 0, 6) &&
          integer(p.momentum, 0, 4) &&
          Array.isArray(p.hand) &&
          p.hand.length <= 4 &&
          Array.isArray(p.drawPile) &&
          Array.isArray(p.discardPile) &&
          p.hand.length + p.drawPile.length + p.discardPile.length === 24 &&
          [...p.hand, ...p.drawPile, ...p.discardPile].every((c) =>
            Object.hasOwn(DOCTRINE_DEFS, c.type),
          ),
        "Invalid deck",
      );
  }
  return s;
}
function restore(state) {
  const s = validate(state);
  if (s.session && !s.session.edition) {
    // Legacy snapshots recorded the AP cost as distance. For a cavalry unit
    // spending two AP to enter woods the only possible legal path was one hex.
    const board = s.session.battle.battle;
    for (const u of board.units) {
      if (
        u.type === "heavy" &&
        u.movedSteps === 2 &&
        board.features.some(
          (f) => f.q === u.q && f.r === u.r && f.movement === "difficult",
        )
      )
        u.movedSteps = 1;
    }
  }
  return s;
}
export function readSave(storage) {
  for (let key of ["rome.1", "rome.backup"])
    try {
      const raw = storage.getItem(key);
      if (raw)
        return {
          state: restore(JSON.parse(raw)),
          backup: key.endsWith("backup"),
        };
    } catch {}
  return {};
}
export function writeSave(storage, s) {
  try {
    const old = storage.getItem("rome.1");
    if (old) {
      try {
        validate(JSON.parse(old));
        storage.setItem("rome.backup", old);
      } catch {}
    }
    storage.setItem("rome.1", JSON.stringify(validate(s)));
    return true;
  } catch {
    return false;
  }
}
function objectiveText(s) {
  const order = theaterOrder(s);
  return order.title + " · " + order.effect;
}
function closeBattle(s, map, events, order) {
  const previouslySecured = theaterOrder(s).complete;
  const cover = s.session.cover === true;
  const b = s.session.battle.battle,
    win = b.outcome === "attacker",
    town = map.sites[s.target],
    before = s.roster.length;
  for (const u of s.roster) {
    const fighter = b.units.find((f) => f.id === u.id);
    u.hp = fighter.strength;
    if (win && u.hp > 0) {
      u.wins = (u.wins ?? 0) + 1;
      if (u.wins >= 3) u.hp = Math.min(capacity(u), u.hp + 1);
    }
  }
  s.roster = s.roster.filter((u) => u.hp > 0);
  const lost = before - s.roster.length;
  s.morale = Math.max(0, Math.min(100, s.morale + (win ? 5 : -21) - lost * 3));
  s.model = s.session.model;
  const earned=honor(s,order,b,s.session.battle,win,lost);
  s.session = null;
  const old = s.gold;
  if (win) {
    s.held.push(town.i);
    s.fame += 10 + town.foes * 3 + Math.max(0, 7 - b.turn);
    s.gold += 13 + town.foes * 2 + s.perks[0] * 2;
    if (town.kind === 0) s.supply = Math.min(20, s.supply + 2);
    if (town.kind === 1) s.gold += 30;
    if (town.kind === 2) s.morale = Math.min(100, s.morale + 8);
    if (town.kind === 3) {
      if (s.roster.length < 8) levy(s, "medium");
      else s.gold += 23;
    }
    if (town.kind === 5) {
      s.gold += 18;
      s.supply = Math.min(20, s.supply + 1);
    }
  }
  const distinction = win && mission(s.chapter, s.target)[1](b, lost);
  if (distinction) {
    s.gold += 12;
    s.fame += 15;
  }
  s.report = {
    distinction,
    cover,
    escort: b.units.some(
      (u) => u.side === "attacker" && u.type === "medium" && alive(u),
    ),
    chapter: s.chapter,
    target: s.target,
    lost,
    rounds: b.turn,
    gold: s.gold - old,
    win,
    day: s.day,
  };
  if(order || s.staff)settleStaff(s,b,earned);
  s.record.push(s.report);
  // Derive progress from confirmed captures, and resolve one-time rewards once.
  const secured = theaterOrder(s).complete;
  const orderEarned = win && secured && !previouslySecured;
  if (orderEarned) {
    s.fame += 25;
    switch (s.chapter) {
      case 0:
        s.supply = Math.min(20, s.supply + 3);
        break;
      case 1:
        s.gold += 30;
        s.supply = Math.min(20, s.supply + 2);
        break;
      case 2:
        if (s.target === 3) s.gold += 45;
        else s.morale = Math.min(100, s.morale + 18);
        break;
      case 4:
        if (s.roster.length < 8) levy(s, "medium");
        else s.gold += 23;
        break;
      case 11:
        s.fame += 100;
        s.morale = Math.min(100, s.morale + 20);
        break;
    }
  }
  if (win && secured) {
    if (s.chapter === 8)
      for (const u of s.roster)
        if (u.type === "heavy") u.hp = Math.min(capacity(u), u.hp + 1);
    if (s.chapter === 9) s.supply = Math.min(20, s.supply + 1);
  }
  if (win) rewardCouncil(s, b, capacity);
  s.report.orderEarned = orderEarned;
  s.report.gold = s.gold - old;
  // Keep the final exchange for immediate presentation only, never duplicate
  // hundreds of event arrays in the persistent campaign chronicle.
  s.report = {
    ...s.report,
    events,
    objective: orderEarned ? objectiveText(s) : null,
  };
  s.phase = "report";
}
export function advise(t) {
  const b = t.battle,
    p = t.players.attacker;
  if (!p.doctrinePlayed) {
    for (const c of p.hand) {
      const action = { type: "play-doctrine", instanceId: c.instanceId };
      if (dispatchMultiplayerAction(t, "attacker", action).accepted)
        return action;
    }
  }
  if (p.momentum >= 2 && p.command <= 1 && !p.surged) return { type: "surge" };
  const options = [],
    enemies = b.units.filter((u) => alive(u) && u.side === "defender");
  for (const u of b.units.filter((u) => alive(u) && u.side === "attacker")) {
    const stats = UNIT_STATS[u.type];
    if (p.command >= 2)
      for (const a of attackableUnits(b, u.id)) {
        const e = enemies.find((v) => v.id === a.unitId);
        const hit = attackPreview(b, u.id, e.id);
        options.push({
          score:
            30 +
            hit.damage +
            (hit.damage === e.strength ? 8 : 0) -
            hit.counter * 2 -
            (hit.counter >= u.strength ? 8 : 0) +
            (e.type === "heavy" ? 1 : 0),
          action: { type: "attack", unitId: u.id, targetUnitId: e.id },
        });
      }
    if (p.command > 0 && !u.acted)
      for (const cell of reachableHexes(b, u.id)) {
        const d = Math.min(...enemies.map((e) => hexDistance(e, cell))),
          gain = Math.min(...enemies.map((e) => hexDistance(e, u))) - d;
        if (gain <= 0) continue;
        options.push({
          score:
            gain +
            (d <= stats.range ? 10 : 0) +
            stats.attack -
            d +
            (cell.charge && d === 1 ? 4 : 0) +
            (u.type === "light" && d === 2 ? 3 : 0) -
            (d === 1 && p.command < 3 ? 8 : 0),
          action: { type: "move", unitId: u.id, q: cell.q, r: cell.r },
        });
      }
  }
  return (
    options.sort((a, b) => b.score - a.score)[0]?.action ?? { type: "end-turn" }
  );
}
const fail = (s) =>
  s.morale <= 0 ||
  s.day >= (s.difficulty === "veteran" ? 14 : 19) ||
  (!s.roster.length && s.gold < 17);
async function apply(s, a, map, field, terrain, commandStaff, roads, dispatch) {
  const action = a.type;
  if (action === "new") return begin(a.difficulty);
  if (action === "retry") {
    check(s.phase === "lost", "No defeat to retry");
    const retry = begin(s.difficulty, s.chapter);
    Object.assign(retry, {
      perks: s.perks,
      record: s.record.filter((r) => r.chapter < s.chapter),
      fame: s.startFame ?? 0,
      startFame: s.startFame ?? 0,
      model: s.model,
    });
    if (s.councils) {
      retry.councils = s.councils;
      delete retry.councils[s.chapter];
    }
    retry.gold += Math.floor(s.chapter / 4) * 34;
    retry.supply = Math.min(
      15,
      Math.min(12, 7 + s.perks[1]) + savedGrain(retry),
    );
    return retry;
  }
  if (s.phase === "battle") {
    if(action==="reinforce"){reinforce(s,a.id);return s}
    const cmd = action === "delegate" ? advise(s.session.battle) : a;
    const prior = s.session.battle.sequence;
    await commandStaff.order(s,cmd);
    // Optional distinctions invite a local counter to the regular commander's
    // doctrine on alternate turns. Reuse the normal legal-order scorer.
    const principal=s.session.battle.tactic;
    const counter=s.session.writ && dispatch && cmd.type==="end-turn" && s.session.battle.battle.turn%2===0;
    if(counter)s.session.battle.tactic=dispatch.counter;
    const res = await actCampaign(s.session, cmd);
    if(counter && res.accepted)res.session.battle.tactic=principal;
    check(res.accepted, res.reason);
    s.session = res.session;
    const events = s.session.battle.events.filter((e) => e.seq > prior);
    const board = s.session.battle.battle;
    if (
      s.chapter === 8 &&
      events.some(
        (e) =>
          e.type === "unit-moved" &&
          e.side === "attacker" &&
          board.features.some(
            (f) => f.q === e.q && f.r === e.r && f.type === "wood",
          ),
      )
    )
      s.session.cover = true;
    recordFeats(s.session,events);
    if (board.outcome) closeBattle(s, map, events,dispatch);
    return s;
  }
  if (action === "ack" && s.phase === "report") {
    s.phase = s.held.includes(10)
      ? s.chapter === theaters.length - 1
        ? "victory"
        : "chapter"
      : fail(s)
        ? "lost"
        : "map";
    s.target = map.sites.find((x) => route(s, x.i) === "Open")?.i ?? 0;
    return s;
  }
  if (s.phase === "chapter" && action === "advance") {
    check(integer(a.perk, 0, 2), "Choose a legacy");
    s.perks[a.perk]++;
    delete s.staff;
    s.chapter++;
    s.startFame = s.fame;
    s.held = [0];
    s.day = 1;
    s.supply = Math.min(15, Math.min(12, 6 + s.perks[1]) + savedGrain(s));
    s.morale = Math.min(100, s.morale + 24);
    s.gold = Math.min(160, s.gold + 48);
    s.target = 1;
    s.phase = "map";
    while (s.roster.length < 4) levy(s, opening[s.roster.length]);
    for (const u of s.roster) u.hp = capacity(u);
    return s;
  }
  check(s.phase === "map", "Order unavailable");
  switch (action) {
    case "survey": case "approach": case "build": case "exchange": case "appoint": case "pledge":
      check(!!dispatch,"Headquarters unavailable");
      staffOrder(s,a,map);
      break;
    case "council":
      chooseCouncil(s, a.i);
      break;
    case "inspect":
      check(integer(a.i, 0, 10), "Unknown site");
      s.target = a.i;
      break;
    case "formation":
      check(integer(a.i, 0, 2), "Unknown formation");
      s.stance = a.i;
      break;
    case "recruit":
      check(
        ranks.includes(a.rank) &&
          s.roster.length < 8 &&
          s.gold >= prices[a.rank],
        "Recruitment unavailable",
      );
      s.gold -= prices[a.rank];
      levy(s, a.rank);
      break;
    case "rest":
      s.day++;
      s.supply = Math.min(20, s.supply + 3);
      s.gold += 5 + s.held.length;
      s.morale = Math.min(100, s.morale + 5);
      for (const u of s.roster) u.hp = Math.min(capacity(u), u.hp + 2);
      if (fail(s)) s.phase = "lost";
      break;
    case "siege": await commandStaff.siege(s,a.plan); break;
    case "march": {
      check(
        route(s, s.target) === "Open",
        "Win an adjacent province and meet the seal requirement",
      );
      check(
        s.supply >= 1 && s.roster.length,
        "Rest or recruit before marching",
      );
      const reinforced = guardedRoad(s) === s.target;
      const { battle } = await field.run({
        orders: {
          reinforced,
          ...(s.frontier ? {frontier:s.frontier}:{}),
          chapter: s.chapter,
          target: s.target,
          stance: s.stance,
          roster: s.roster,
          difficulty: s.difficulty,
        },
      });
      s.session = startCampaignBattle(battle, {
        seed: [s.chapter, s.target, s.day, s.stance,...(s.frontier?[s.frontier.war.seed]:[])].join("/"),
        model: s.model,
      });
      s.session.reinforced = reinforced;
      s.session.edition = 2;
      const secured = theaterOrder(s).complete;
      s.session.battle.tactic = commander(s.chapter);
      s.session.battle.ferriesCut = s.chapter === 7 && secured;
      const t = s.session.battle,
        p = t.players.attacker;
      p.supply += s.stance === 0 ? 1 : s.stance === 2 ? -1 : 0;
      p.momentum = Math.min(
        4,
        (s.stance === 1 ? 1 : 0) +
          Math.floor(s.perks[2] / 2) +
          (s.chapter === 6 && secured ? 2 : 0),
      );
      p.command = Math.min(
        6,
        4 +
          Number(s.held.some((i) => i && map.sites[i].kind === 4)) +
          Number(s.perks[2] > 0) +
          Number(s.chapter === 3 && secured),
      );
      for (const u of t.battle.units)
        if (u.side === "attacker") {
          const source = s.roster.find((x) => x.id === u.id);
          u.maxStrength = capacity(source);
          u.strength = source.hp;
          u.morale = Math.min(
            100,
            Math.max(20, s.morale + [0, -8, 12][s.stance]),
          );
        }
      if(terrain) {
        const {land} = await terrain.run({request:{chapter:s.chapter,target:s.target,features:t.battle.features,site:map.sites[s.target],frontier:map.frontier||null}});
        if(land.enabled){
          if(roads)land.routes=(await roads.run({request:{land}})).route;
          t.battle.land=land;
        }
      }
      deployCouncil(s, t);
      await commandStaff.deploy(s);
      deployStaff(s);
      s.phase = "battle";
      s.day++;
      s.supply--;
      break;
    }
    default:
      throw Error("Unknown order");
  }
  return s;
}
export const operation = (id, inputs, outputs, execute) => ({
  id,
  version: "1",
  pure: true,
  inputs,
  outputs,
  execute,
});
export const kit = (domain, createApi) =>
  defineDomainServiceKit({
    id: "rome-" + domain,
    domain,
    version: "1.0.0",
    stability: "candidate",
    createApi,
  });
export async function openGame({ theater, field, roam, range, landscape, settlement, maneuver, siege, frontier, routes, aftermath, eagles, state, operations = [] }) {
  const engine = createEngine({
    sequence: {
      operations: [
        operation(
          "rome.provinces",
          { chapter: "number" },
          { map: "object" },
          ({ chapter }) => ({ map: mapFor(chapter) }),
        ),
        operation(
          "rome.deploy",
          { orders: "object" },
          { battle: "object" },
          ({ orders }) => ({ battle: encounter(orders) }),
        ),
        landscapeOp,
        dispatchOp,
        ...frontierOps,
        ...logisticsOps,
        ...militaryOps,
        ...settlementOps,
        ...rideOps,
        ...operations,
      ],
    },
  });
  const maps = engine.n.sequence.prepare(theater),
    riding=roam && engine.n.sequence.prepare(roam),
    rangeTiles=range && engine.n.sequence.prepare(range),
    commandStaff = military(engine,{maneuver,siege}),
    roads = routes && engine.n.sequence.prepare(routes),
    ledger = aftermath && engine.n.sequence.prepare(aftermath),
    towns = settlement && engine.n.sequence.prepare(settlement),
    terrain = landscape && engine.n.sequence.prepare(landscape),
    fields = engine.n.sequence.prepare(field);
  const messenger = eagles && engine.n.sequence.prepare(eagles);
  const briefs = new Map();
  async function brief(map,i) {
    if(!messenger) return null;
    const request=dispatchRequest(map,i);
    const key=JSON.stringify(request);
    if(!briefs.has(key)){
      const {order}=await messenger.run({request});
      if(briefs.size>=64)briefs.clear();
      briefs.set(key,order);
    }
    return clone(briefs.get(key));
  }
  let current = restore(clone(state ?? begin())),
    world = current.frontier?frontierMap(current):(await maps.run({ chapter: current.chapter })).map,
    busy = false;
  engine.installKit(
    kit("campaign", () => ({
      getState: () => clone(current),
      getMap: () => clone(world),
      dispatch: (i=current.target)=>brief(world,i),
      // Preview the same immutable factory inputs used at deployment. Nothing advances.
      async scout(){
        const s=current, map=world;
        if(!terrain || !roads || s.phase!=="map" || route(s,s.target)!=="Open")return null;
        const {battle}=await fields.run({orders:{chapter:s.chapter,target:s.target,
          roster:s.roster,stance:s.stance,difficulty:s.difficulty,reinforced:guardedRoad(s)===s.target,
          ...(s.frontier?{frontier:s.frontier}:{})}});
        const {land}=await terrain.run({request:{chapter:s.chapter,target:s.target,
          features:battle.board.featureCells,site:map.sites[s.target],frontier:map.frontier||null}});
        const garrison=isScouted(s)?battle.board.cells.filter(c=>c.side==="defender")
          .map(({q,r,unitType:type})=>({q,r,type})):null;
        return {...land,...(garrison?{garrison}:{}),routes:(await roads.run({request:{land}})).route};
      },
      async ridingGround(region=null){
        const s=current;
        check(riding && terrain && roads && rangeTiles && (region!==null || ((s.phase==="map"||s.frontier?.outcome)&&!s.frontier?.retired)),"No roads available");
        let map=world,f=s.frontier;
        if(region!==null){
          if(f){
            check(Number.isSafeInteger(region.x)&&Number.isSafeInteger(region.z),"Unknown sector");
            const sector=sectorAt(f.seed,f.x+region.x,f.z+region.z);
            // The dormant sector uses the same place-name and height seeds as an active war.
            // Its troops and economic state stay outside the campaign transaction.
            f={...f,war:{...f.war,sector}};
            map=mapFor(sector.chapter,f);
          }else{
            check(integer(region.chapter,0,11),"Unknown theater");
            map=mapFor(region.chapter);
          }
        }
        const lands=[];
        for(let target=1;target<=10;target++){
          const {battle}=await fields.run({orders:{chapter:map.id,target,roster:s.roster,
            stance:s.stance,difficulty:s.difficulty,...(f?{frontier:f}:{})}});
          const {land}=await terrain.run({request:{chapter:map.id,target,
            features:battle.board.featureCells,site:map.sites[target],frontier:map.frontier||null}});
          land.routes=(await roads.run({request:{land}})).route;
          lands.push(land);
        }
        const home=s.frontier?{x:s.frontier.x,z:s.frontier.z,seed:s.frontier.seed}:null;
        return (await riding.run({request:{map,lands,home}})).world;
      },
      async rangeTile(patch){
        return rangeTiles.run({patch});
      },
      async command(a) {
        check(!busy, "Wait for the current order");
        busy = true;
        try {
          const advance = async (s,order,map) => {
            const n=order.type==="province"?s:await apply(s,order,map,fields,terrain,commandStaff,roads,await brief(map,s.target));
            await updateRealm(current,n,order,map,towns);
            if(order.type==="advance")transferOffice(n,current);
            if(current.phase==="map"&&n.day>current.day&&current.chapter===n.chapter&&n.staff){
              for(let d=current.day;d<n.day;d++)supportDawn(n);
            }
            if(ledger && current.phase==="battle" && n.phase==="report"){
              const world=n.frontier?.serial??0;
              const key=[world,n.chapter,n.target,n.report.day,n.record.length].join("/");
              n.history=(await ledger.run({request:{history:current.history??null,report:n.report,
                army:current.roster,survivors:n.roster,key,world}})).history;
            }
            if(order.type==="retry" && current.history){
              const entries=current.history.entries.filter(e=>e.chapter!==current.chapter);
              n.history={version:1,entries,total:current.history.total-current.history.entries.length+entries.length};
            }
            return n;
          };
          const next = await frontierCommand({state:clone(current),action:clone(a),world,apply:advance,
            fields,begin,restore,sequence:engine.n.sequence,document:frontier});
          if(a.type==="frontier-cross"||(a.type==="frontier-new"&&a.inherit))transferOffice(next,current);
          validate(next);
          const nextWorld =
            next.frontier?frontierMap(next):!current.frontier && next.chapter === current.chapter
              ? world
              : (await maps.run({ chapter: next.chapter })).map;
          engine.tick(1 / 60);
          current = next;
          world = nextWorld;
          return clone(current);
        } finally {
          busy = false;
        }
      },
    })),
  );
  return engine;
}
