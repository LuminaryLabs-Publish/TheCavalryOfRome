// The encounter graph and the after-action record have no external writes.
// They run in the same candidate transaction as the card engine.
const offsets = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];
export function connect({ request: { land } }) {
  const cells = land.cells,
    edges = [],
    queue = [],
    reachable = new Set();
  const blocked = (c) => !c || c.type === "river" || c.type === "rock";
  for (const c of cells) {
    const links = [];
    if (!blocked(c)) {
      for (const [a, b] of offsets) {
        const q = c.q + a,
          r = c.r + b;
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > 4) continue;
        const k = land.index[(r + 4) * 9 + q + 4],
          other = cells[k];
        if (!blocked(other)) links.push(k);
      }
      if (c.r === -4) queue.push(edges.length);
    }
    edges.push(links);
  }
  while (queue.length) {
    const k = queue.pop();
    if (reachable.has(k)) continue;
    reachable.add(k);
    queue.push(...edges[k]);
  }
  if (![...reachable].some((k) => cells[k].r === 4))
    throw Error("No road through the battlefield");
  const spans = cells.filter((c) => c.type === "bridge").length;
  if (land.wet && !spans) throw Error("Missing crossing");
  const ranks = [-1, 0, 1].map((side) => {
    const flank = cells.filter((c) => Math.sign(c.x) === side);
    return (
      Math.round((100 * flank.reduce((n, c) => n + c.h, 0)) / flank.length) /
      100
    );
  });
  return { route: { spans, ranks, reachable: reachable.size } };
}
// Carry the name of a standard separately from the four local deployment slots.
export function standardOf(unit, war = 0) {
  return unit.standard ?? war + "/" + unit.id.slice(4);
}
export function validStandard(id) {
  return (
    typeof id === "string" &&
    /^\d{1,16}\/[1-9]\d{0,6}$/.test(id) &&
    id.split("/").every((n) => Number.isSafeInteger(+n))
  );
}
const officers = [
  "Aemilia",
  "Flaccus",
  "Lucius",
  "Aquila",
  "Sabinus",
  "Gallus",
  "Rufus",
  "Crispus",
  "Felix",
  "Priscus",
  "Marcellus",
  "Severus",
  "Paullus",
  "Drusus",
  "Pavo",
  "Silvanus",
  "Cassius",
  "Corvinus",
  "Scaeva",
  "Titus",
  "Maximus",
  "Scipio",
  "Aulus",
  "Cato",
];
export function standardName(standard) {
  if (!validStandard(standard)) return "Reserve";
  const [war, id] = standard.split("/").map(Number);
  const name =
    officers[((war % officers.length) * 7 + id - 1) % officers.length];
  return name + (war ? " · " + war + "." : " · ") + id;
}
export function lossesFor(entry) {
  return (entry?.lostStandards ?? []).map(standardName).join(", ");
}
export function record({
  request: { history, report, army, survivors, key, world },
}) {
  const last = history?.entries?.at(-1);
  if (last?.key === key) return { history };
  const entries = history?.entries?.slice(-31) ?? [];
  const lost = army.filter((u) => !survivors.some((v) => v.id === u.id));
  const fallen = lost.map((u) => u.id),
    lostStandards = lost.map((u) => standardOf(u, world));
  entries.push({
    key,
    world,
    site: report.target,
    chapter: report.chapter,
    day: report.day,
    victory: report.win,
    fallen,
    lostStandards,
    rounds: report.rounds,
    escort: !!report.escort,
  });
  return { history: { version: 1, total: (history?.total ?? 0) + 1, entries } };
}
export const logisticsOps = [
  ["connect", connect, "route"],
  ["record", record, "history"],
].map(([id, execute, out]) => ({
  id: "rome." + id,
  version: "1",
  pure: true,
  inputs: { request: "object" },
  outputs: { [out]: "object" },
  execute,
}));
export function validHistory(h) {
  return (
    !h ||
    (h.version === 1 &&
      Number.isSafeInteger(h.total) &&
      Array.isArray(h.entries) &&
      h.total >= h.entries.length &&
      h.entries.length <= 32 &&
      new Set(h.entries.map((e) => e.key)).size === h.entries.length &&
      h.entries.every(
        (e) =>
          e &&
          Number.isSafeInteger(e.world) &&
          e.world >= 0 &&
          Number.isInteger(e.site) &&
          e.site >= 1 &&
          e.site <= 10 &&
          Number.isInteger(e.chapter) &&
          e.chapter >= 0 &&
          e.chapter < 12 &&
          typeof e.victory === "boolean" &&
          typeof e.key === "string" &&
          e.key.length < 120 &&
          Array.isArray(e.fallen) &&
          e.fallen.length <= 8 &&
          (e.lostStandards === undefined ||
            (Array.isArray(e.lostStandards) &&
              e.lostStandards.length === e.fallen.length &&
              e.lostStandards.every(validStandard))) &&
          e.fallen.every((x) => /^ala-\d+$/.test(x)),
      ))
  );
}
