import test from "node:test";
import assert from "node:assert/strict";
import {
  createMultiplayerBattle,
  dispatchMultiplayerAction,
  DOCTRINE_DEFS,
} from "../multiplayer/turn-rules.mjs";
import { reachableHexes } from "../tactical/hex-combat.mjs";
import { marchReport, strikeReport } from "../imperium/field-orders.mjs";
import { emblem } from "../imperium/interface.mjs";

const fixture = () =>
  createMultiplayerBattle({
    active: true,
    board: {
      radius: 4,
      cells: [
        { unitId: "a", side: "attacker", unitType: "heavy", q: 0, r: 0 },
        { unitId: "d", side: "defender", unitType: "light", q: 3, r: 0 },
      ],
      featureCells: [{ type: "road", q: 2, r: 0 }],
    },
  });
const road = (state) =>
  reachableHexes(state.battle, "a").find((x) => x.q === 2 && x.r === 0);
test("the route forecast respects Command, road income and the actual charge line", () => {
  const game = fixture(),
    before = structuredClone(game),
    u = game.battle.units[0];
  const move = road(game);
  assert.match(marchReport(game, u, move), /charge available · \+1 momentum/);
  assert.equal(strikeReport(game.battle, "a", "d"), null);
  const closed = reachableHexes(game.battle, "a").find(
    (x) => x.q === -2 && x.r === 0,
  );
  assert.doesNotMatch(marchReport(game, u, closed), /charge available/);
  assert.deepEqual(game, before);
  game.players.attacker.command = 2;
  assert.doesNotMatch(marchReport(game, u, move), /charge available/);
  game.players.attacker.roadMomentumEarned = true;
  assert.doesNotMatch(marchReport(game, u, move), /momentum/);
  game.players.attacker.command = 0;
  assert.equal(marchReport(game, u, move), "Route closed");
});

test("a destructive charge, a rout and a melee reply have different forecasts", () => {
  const game = fixture();
  const { state } = dispatchMultiplayerAction(game, "attacker", {
    type: "move",
    unitId: "a",
    q: 2,
    r: 0,
  });
  const board = state.battle;
  assert.equal(
    strikeReport(board, "a", "d"),
    "Charge · 6 damage · enemy destroyed",
  );
  board.units[1].strength = 7;
  assert.equal(
    strikeReport(board, "a", "d"),
    "Charge · 6 damage · enemy routed",
  );
  board.units[0].movedSteps = 1;
  assert.equal(strikeReport(board, "a", "d"), "Strike · 4 damage · 1 return");
  assert.equal(board.units[1].strength, 7);
});
test("the field hand and command bar have a glyph for every order", () => {
  const orders = Object.values(DOCTRINE_DEFS).map((d) =>
    d.icon === "flag" ? "banner" : d.icon,
  );
  for (const id of [
    ...orders,
    "line",
    "wedge",
    "screen",
    "council",
    "surge",
    "delegate",
    "rally",
  ])
    assert.match(emblem(id), /<path d="M/);
});
