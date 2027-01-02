// Run the same installed API as the browser. All actions pass normal validation.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { openGame } from "../cavalry-of-rome/imperium/campaign.mjs";
import { council } from "../cavalry-of-rome/imperium/council.mjs";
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
// The optional flag selects the same position in each theater’s pair.
// Leave it out to replay the original route without issuing standing orders.
const flag = process.argv[3];
if (flag !== undefined)
  assert.match(flag, /^--council=[01]$/, "Choose --council=0 or --council=1");
const choice = flag === undefined ? null : Number(flag.at(-1));
const engine = await openGame({
  theater: read("theater"),
  field: read("field"),
  ...Object.fromEntries(["landscape","routes","settlement","maneuver","siege","aftermath","frontier","eagles"].map(k=>[k,read(k)])),
});
const campaign = engine.n.campaign;
const retryChoices = new Map();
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
    if (choice !== null && state.councils?.[state.chapter] === undefined) {
      assert.ok(council(state).available);
      await command("council", { i: choice });
    }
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
    // Repeating a lost chapter with an identical army, route and stance
    // can repeat the loss indefinitely. Keep the same difficulty and
    // standing order, vary formations and the approach using public orders.
    const failed = retryChoices.get(state.chapter) || 0;
    if (failed && mode === "veteran") {
      const stance = failed % 3;
      if (state.stance !== stance) await command("formation", { i: stance });
      if (failed >= 2) open.sort((a,b) => (b.i === 10) - (a.i === 10) || b.foes-a.foes || a.i-b.i);
    }
    const capital = open.find(town => town.i === 10);
    const town = mode === "conquest" ? open[0] : capital || open.at(-1);
    await command("inspect", { i: town.i });
    if(process.env.PLEDGE==="1"){
      const brief=await campaign.dispatch();
      assert.equal(brief.name,town.name);
      await command("pledge");
    }
    await command("march");
  } else if (state.phase === "battle") await command("delegate");
  else if (state.phase === "report") await command("ack");
  else if (state.phase === "chapter")
    await command("advance", {
      perk:
        mode === "frontier" ? (state.chapter < 2 ? 2 : state.chapter % 3) : 2,
    });
  else if (state.phase === "lost" && retries < 10) {
    retryChoices.set(state.chapter, (retryChoices.get(state.chapter) || 0) + 1);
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
if (choice !== null) {
  for (let chapter = 0; chapter < 12; chapter++)
    assert.equal(council(state, chapter).index, choice);
} else assert.equal(state.councils, undefined);
console.log(
  JSON.stringify({
    mode,
    retries,
    chaptersRetried: Object.fromEntries(retryChoices),
    actions,
    battles: battles.length,
    citations:battles.filter(b=>b.citation).length,prisoners:battles.reduce((total,b)=>total+(b.captives??0),0),
    won: won.length,
    rounds: battles.reduce((n, r) => n + r.rounds, 0),
    capitals: 12,
    orders: won.filter((r) => r.orderEarned).map((r) => r.chapter + 1),
    renown: state.fame,
    ...(choice === null
      ? {}
      : {
          council: choice,
          councils: Object.keys(state.councils).length,
          councilReports: battles.filter((r) => r.councilEffect).length,
        }),
  }),
);
