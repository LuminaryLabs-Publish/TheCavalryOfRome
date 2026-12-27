// Run the same installed API as the browser. All actions pass normal validation.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { openGame } from "../cavalry-of-rome/imperium/campaign.mjs";
import { route } from "../cavalry-of-rome/imperium/war.mjs";
const read = (name) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../cavalry-of-rome/imperium/" + name + ".nexus",
        import.meta.url,
      ),
    ),
  );
const mode = process.argv[2] ?? "frontier";
assert.ok(["frontier", "veteran", "conquest"].includes(mode));
const engine = await openGame({
  theater: read("theater"),
  field: read("field"),
});
const campaign = engine.n.campaign;
let state = campaign.getState(),
  actions = 0,
  retries = 0;
async function command(type, params = {}) {
  state = await campaign.command({ type, ...params });
  actions++;
}
if (mode === "veteran") await command("new", { difficulty: mode });
while (state.phase !== "victory" && actions < 20000) {
  if (state.phase === "map") {
    while (state.roster.length < 8 && state.gold >= 34)
      await command("recruit", { rank: "heavy" });
    if (!state.roster.length && state.gold >= 17)
      await command("recruit", { rank: "light" });
    if (
      !state.supply ||
      state.roster.some((u) => u.hp <= 3) ||
      (state.roster.length < 4 && state.day < 6)
    ) {
      await command("rest");
      continue;
    }
    const open = campaign
      .getMap()
      .sites.filter((x) => route(state, x.i) === "Open");
    await command("inspect", { i: open.at(mode === "conquest" ? 0 : -1).i });
    await command("march");
  } else if (state.phase === "battle") await command("delegate");
  else if (state.phase === "report") await command("ack");
  else if (state.phase === "chapter")
    await command("advance", {
      perk:
        mode === "frontier" ? (state.chapter < 2 ? 2 : state.chapter % 3) : 2,
    });
  else if (state.phase === "lost" && retries < 10) {
    retries++;
    await command("retry");
  } else
    throw Error(
      JSON.stringify({
        chapter: state.chapter,
        day: state.day,
        phase: state.phase,
        record: state.record.slice(-3),
      }),
    );
}
assert.equal(state.phase, "victory");
const battles = state.record,
  won = battles.filter((r) => r.win);
assert.equal(won.filter((x) => x.target === 10).length, 12);
if (mode === "conquest") assert.equal(won.length, 120);
console.log(
  JSON.stringify({
    mode,
    retries,
    actions,
    battles: battles.length,
    won: won.length,
    rounds: battles.reduce((n, r) => n + r.rounds, 0),
    capitals: 12,
    orders: won.filter((r) => r.orderEarned).map((r) => r.chapter + 1),
    renown: state.fame,
  }),
);
