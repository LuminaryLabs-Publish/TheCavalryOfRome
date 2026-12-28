// The same deterministic resolver previews attacks and plays the actual battle.
// No estimates of morale loss, counterattacks or charge distance live in the UI.
import {
  attackableUnits,
  performCombatAction,
} from "../tactical/hex-combat.mjs";
import { dispatchMultiplayerAction } from "../multiplayer/turn-rules.mjs";
import { point, key } from "./war.mjs";

export function strikeReport(board, unitId, targetUnitId) {
  const result = performCombatAction(board, {
    type: "attack",
    unitId,
    targetUnitId,
  });
  if (!result.accepted) return null;
  const defender = result.state.units.find((a) => a.id === targetUnitId);
  const attacker = result.state.units.find((a) => a.id === unitId);
  const { charge, damage } = result.events[0];
  const counter =
    result.events.find((e) => e.type === "counterattacked")?.damage || 0;
  const outcome =
    defender.status === "ready"
      ? attacker.status === "ready"
        ? counter + " return"
        : "unit " + attacker.status
      : "enemy " + defender.status;
  return (
    (charge ? "Charge" : "Strike") + " · " + damage + " damage · " + outcome +
    (result.events[0].note ? " · " + result.events[0].note : "")
  );
}

// Only run this when a commander inspects a route. In particular, a potential
// charge is not a promise of a strike if the last Command is being spent.
export function marchReport(game, unit, move) {
  const { q, r } = move;
  const prefix =
    (move.charge ? "Ride" : "Move") +
    " " +
    move.steps +
    " " +
    (move.steps === 1 ? "hex" : "hexes");
  const result = dispatchMultiplayerAction(game, "attacker", {
    type: "move",
    unitId: unit.id,
    q,
    r,
  });
  if (!result.accepted) return "Route closed";
  const player = result.state.players.attacker;
  const bonus =
    (player.momentum > game.players.attacker.momentum ? " · +1 momentum" : "") +
    (move.note ? " · " + move.note : "");
  if (
    !unit.acted &&
    player.command >= 2 &&
    result.state.battle.ordersRemaining
  ) {
    const available = attackableUnits(result.state.battle, unit.id);
    const enemy = available.length;
    const charge = move.charge && (!game.battle.land || available.some((t) =>
      performCombatAction(result.state.battle, {
        type: "attack", unitId: unit.id, targetUnitId: t.unitId,
      }).events[0]?.charge));
    if (enemy)
      return (
        prefix +
        " · " +
        (charge ? "charge" : "strike") +
        " available" +
        bonus
      );
  }
  return prefix + " · 1 Command" + bonus;
}

function glyph(from, move) {
  if (!move.charge)
    return '<svg aria-hidden="true" viewBox="0 0 30 30"><path fill="#164449" stroke="#e2fff4" d="M15 2 28 15 15 28 2 15Z"/><path fill="#c0f6ea" stroke="none" d="M15 9 21 15 15 21 9 15Z"/></svg>';
  const [x, z] = point(from),
    [dx, dz] = point(move);
  const angle = Math.round((Math.atan2(dz - z, dx - x) * 180) / Math.PI);
  return (
    '<svg aria-hidden="true" viewBox="0 0 30 30" style="transform:rotate(' +
    angle +
    'deg)"><path stroke="#ffea9c" fill="#713113" d="M2 5h14l12 10-12 10H2l9-10Z"/><path stroke="#fff4b7" d="m12 9 7 6-7 6"/></svg>'
  );
}

export function displayOrders({
  game,
  unit,
  choices,
  scene,
  labels,
  forecast,
}) {
  const board = game.battle;
  const markers = new Map(
    [...labels.querySelectorAll("[data-pick]")].map((el) => [
      el.dataset.pick,
      el,
    ]),
  );
  const initial = forecast.textContent;
  let active;
  const bind = (el, detail, route, hostile) => {
    const enter = () => {
      if (active === el || !el.isConnected) return;
      active = el;
      forecast.textContent = detail();
      scene.preview?.(route, hostile);
    };
    const leave = () => {
      if (active !== el) return;
      active = null;
      forecast.textContent = initial;
      scene.preview?.([]);
    };
    // Use actual FocusEvents, preserving the camera's own onfocus handler.
    // Markers are replaced on each paint, so listeners go away with the nodes.
    el.addEventListener("focus", enter);
    el.addEventListener("blur", leave);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
  };
  for (const move of choices.moves) {
    const el = markers.get("cell:" + key(move.q, move.r));
    if (!el) continue;
    el.title =
      (move.charge ? "Ride" : "Move") +
      " · 1 Command · " +
      move.cost +
      " movement · " +
      move.path.map((c) => key(c.q, c.r)).join(" → ");
    el.setAttribute("aria-label", el.title);
    el.classList.toggle("charge", move.charge);
    el.innerHTML = glyph(unit, move);
    bind(
      el,
      () => marchReport(game, unit, move),
      [point(unit), ...move.path.map(point)],
      false,
    );
  }
  for (const target of board.units) {
    const marker = markers.get("unit:" + target.id);
    if (!marker) continue;
    marker.style.setProperty(
      "--strength",
      (100 * target.strength) / target.maxStrength + "%",
    );
    marker.classList.toggle(
      "spent-turn",
      target.side === "attacker" && target.acted && target.moved,
    );
    if (!choices.targets.some((t) => t.unitId === target.id)) continue;
    const report = strikeReport(board, unit.id, target.id);
    if (!report) continue;
    marker.title =
      (marker.getAttribute("aria-label") || "Enemy") +
      " · " +
      report +
      " · 2 Command";
    marker.setAttribute("aria-label", marker.title);
    bind(marker, () => report, [point(unit), point(target)], true);
  }
}
