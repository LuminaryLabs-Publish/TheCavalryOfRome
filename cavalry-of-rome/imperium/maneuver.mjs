import { performCombatAction } from "../tactical/hex-combat.mjs";
import { landSurface } from "./landscape.mjs";
import { support, surveyGrid, sight, traceRidges } from "../tactical/maneuver-rules.mjs";
import { assessSiege, applySiege, investments } from "./siege.mjs";
import { guardedRoad, route } from "./war.mjs";

// Keep command checks pure. Only the existing campaign transaction commits
// movement, deals damage and gives the opponent its activation.
function forecast({ board, order }) {
  if (!board.land) return { accepted: true };
  if (order.type === "deploy") {
    return { accepted: true, obscured: traceRidges(board.land, landSurface) };
  }
  const result = performCombatAction(board, order);
  if (!result.accepted) return { accepted: false, reason: result.reason };
  const event = result.events[0];
  if (order.type === "move") {
    const u = result.state.units.find((x) => x.id === order.unitId);
    return {
      accepted: true, path: event.path, movement: event.cost, command: 1,
      charge: event.charge, fatigue: u.fatigue, ...support(result.state, u),
    };
  }
  return {
    accepted: true, damage: event.damage, charge: event.charge, command: 2,
    counter: result.events.find((e) => e.type === "counterattacked")?.damage ?? 0,
    note: event.note ?? "",
  };
}
const rules = [
  ["maneuver", "forecast", forecast],
  ["siege", "invest", assessSiege],
];

export const militaryOps = rules.map(([, id, resolve]) => ({
  id: "rome." + id,
  version: "1",
  pure: true,
  inputs: { request: "object" },
  outputs: { result: "object" },
  execute: ({ request }) => ({ result: resolve(request) }),
}));

// The browser loads editable documents. Existing headless callers can supply
// only the original two documents and still use precisely the same operations.
function definition([name, id]) {
  return {
    id: "rome." + name, version: "1",
    inputs: { request: "object" },
    steps: [{ id: "plan", use: "rome." + id, version: "1", bind: { request: "input.request" } }],
    outputs: { result: "object" }, publish: { result: "plan.result" },
  };
}
export const templates = rules.map(definition);

function request(s, plan) {
  return {
    plan, gold: s.gold, supply: s.supply, day: s.day,
    deadline: s.difficulty === "veteran" ? 14 : 19,
    reinforced: guardedRoad(s) === s.target,
  };
}
const fort = (s) => s.target === 10 && route(s, s.target) === "Open";
export function military(engine, docs = {}) {
  const [field, investment] = rules.map(([name], i) =>
    engine.n.sequence.prepare(docs[name] ?? templates[i]));
  return {
    async siege(s, plan) {
      if (s.phase !== "map" || !fort(s)) throw Error("No accessible stronghold");
      const { result } = await investment.run({ request: request(s, plan) });
      if (result.reason) throw Error(result.reason);
      if (plan === "cancel") delete s.siege;
      else s.siege = { chapter: s.chapter, plan };
    },
    async deploy(s) {
      const b = s.session.battle.battle;
      if (b.land) {
        b.posture = s.stance;
        if (b.land.enabled) {
          const { result } = await field.run({
            request: { board: { land: b.land }, order: { type: "deploy" } },
          });
          b.obscured = result.obscured;
        }
        for (const u of b.units) {
          u.fatigue = 0;
          u.runUp = false;
          u.heading = null;
        }
        if (fort(s) && s.siege?.chapter === s.chapter) {
          const { result } = await investment.run({ request: request(s, s.siege.plan) });
          applySiege(s, result);
        }
      }
      delete s.siege;
    },
    async order(s, cmd) {
      const b = s.session.battle.battle;
      if (!b.land || !["move", "attack"].includes(cmd.type)) return;
      const order = cmd.type === "move"
        ? { type: cmd.type, unitId: cmd.unitId, q: cmd.q, r: cmd.r }
        : { type: cmd.type, unitId: cmd.unitId, targetUnitId: cmd.targetUnitId };
      const { result } = await field.run({ request: { board: { ...b, log: [] }, order } });
      if (!result.accepted) throw Error(result.reason);
      return result;
    },
  };
}

export function validMilitary(s) {
  if (s.siege !== undefined && (!s.siege || !["map", "lost"].includes(s.phase) ||
      s.siege.chapter !== s.chapter || !Object.hasOwn(investments, s.siege.plan)))
    return false;
  const b = s.session?.battle?.battle;
  if (!b?.land) return true;
  if (b.posture !== s.stance || !Array.isArray(b.land.cells) ||
      b.land.cells.length !== 61 || surveyGrid(b).size !== 61 ||
      b.land.cells.some(({ q, r, h }) => !Number.isInteger(q) || !Number.isInteger(r) ||
        Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > 4 || !Number.isFinite(h))) return false;
  if (b.obscured !== undefined && (!b.obscured || Array.isArray(b.obscured) ||
      typeof b.obscured !== "object" ||
      !Object.entries(b.obscured).every(([k,v]) => v === true && /^\d{1,4}$/.test(k) && +k < 6561)))
    return false;
  if (b.investment !== undefined) {
    if (s.target !== 10 || !b.investment || !Object.hasOwn(investments, b.investment.plan))
      return false;
    const expected = assessSiege({ ...request(s, b.investment.plan), reinforced: s.session.reinforced });
    if (b.investment.delay !== expected.delay || b.investment.relief !== expected.relief)
      return false;
  }
  return Array.isArray(b.units) && b.units.every((u) =>
    Number.isInteger(u.fatigue) && u.fatigue >= 0 && u.fatigue <= 8 &&
    typeof u.runUp === "boolean" &&
    (!u.runUp || (u.type === "heavy" && u.moved && u.heading && u.movedSteps >= 2)) &&
    (u.heading === null || (u.heading && Number.isInteger(u.heading.q) &&
      Number.isInteger(u.heading.r) && Math.max(Math.abs(u.heading.q),
        Math.abs(u.heading.r), Math.abs(u.heading.q + u.heading.r)) === 1)));
}

export function siegePanel(s, btn) {
  if (s.phase !== "map" || !fort(s)) return "";
  const label = investments[s.siege?.plan]?.title ?? "Direct assault";
  return "<h3>Siege · " + label + "</h3>" +
    "<p>Choose an approach before marching. The next march closes these orders.</p>" +
    Object.entries(investments).map(([id, p]) => {
      const effect = assessSiege(request(s, id));
      return btn("siege-" + id, p.title + " · " + p.cost, s.siege?.plan === id ? "on" : "",
        !!effect.reason, effect.reason || p.effect) +
        "<p>" + (effect.reason || p.effect.replace("round 4", "round " + effect.relief)) + "</p>";
    }).join("") + (s.siege ? btn("siege-cancel", "Cancel siege") : "");
}

export function fieldBrief(b, u) {
  if (!b?.land) return "";
  const grid = surveyGrid(b);
  const { supplied, cohesive } = support(b, u, grid);
  const enemy = b.units.filter((x) => x.side !== u.side && x.status === "ready");
  const visible = enemy.filter((x) => sight(b, u, x, grid)).length;
  const post = b.investment;
  return "<p>Fatigue " + u.fatigue + "/8 · " +
    (supplied ? "In supply" : "Away from stores") + " · " +
    (cohesive ? "Supported" : "Isolated") + " · " + visible + "/" +
    enemy.length + " enemies in sight</p>" +
    "<p>Climbs slow the ranks. Cavalry needs a clear two-step run and a forward target. " +
    "At 5 fatigue, attacks weaken and charges stop. Rally clears fatigue. " +
    "Roads and nearby legions speed recovery. Scouts expose cover. " +
    "Attack from opposite sides to break morale.</p><p>" +
    ["Line absorbs morale shock beside allies.", "Wedge can charge up a slightly steeper incline.",
      "Screen lets skirmishers spot targets one hex farther."][b.posture] + "</p>" +
    (post ? "<p>" + investments[post.plan].title + " · " +
       investments[post.plan].effect.replace("round 4", "round " + post.relief) + "</p>" : "");
}
