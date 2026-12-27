import { library, climateRig } from "./surfaces.mjs";
import { operation } from "./campaign.mjs";
import { math, sampleParticles } from "../vendor/runtime.mjs";
import { hexes, point } from "./war.mjs";
import { masonry } from "./model-towns.mjs";
import { foundry } from "./model-troops.mjs";
import { landscape, insignia } from "./model-world.mjs";
export { variantCount, variantId, catalog } from "./model-craft.mjs";

export const climates = {
  olive: ["#436d39", "#ad9c4c", "#635745"],
  alpine: ["#668270", "#98a27a", "#939492"],
  pine: ["#42664a", "#879340", "#636452"],
  desert: ["#bd8347", "#eac37a", "#ac6141"],
  ochre: ["#969042", "#d1a052", "#9a6949"],
  coast: ["#618955", "#c4b96b", "#887558"],
};
function rng(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function relief({ request: { map, battle } }) {
  const rand = rng(5253 + map.id),
    peaks = [];
  if (!battle)
    for (let j = 0; j < 41; j++) {
      let x = rand() * 23 - 11.5,
        z = (rand() > 0.5 ? 1 : -1) * (4.2 + rand() * 2.45);
      peaks.push([x, z, 0.6 + rand() * 2.45, 0.45 + rand() * 0.75]);
    }
  return {
    ground: {
      biome: map.biome,
      peaks,
      seed: map.id,
      sites: map.sites.map((p) => [p.x, p.z]),
      battle: !!battle,
      palette: climates[map.biome],
    },
  };
}
export function height(g, x, z) {
  const s = g.seed;
  const wave =
    0.24 * Math.cos(x * 1.59 + s) * Math.sin(z * 1.54) +
    0.073 * Math.sin(x * 3.8 + z * 2.1) +
    0.036 * Math.sin(x * 9 - z * 4) +
    0.018 * Math.sin(x * 23 + z * 17);
  if (g.battle)
    return (
      Math.min(3, Math.max(0, Math.hypot(x, z) - 7.85) * 0.63) * (0.86 + wave)
    );
  let h = 0.29 + wave * 0.45 + 0.13 * Math.cos(x * 0.8 - z * 0.85 + s);
  for (const [px, pz, size, width] of g.peaks) {
    const d =
      Math.hypot(
        (px - x) * 0.76 + 0.15 * Math.sin(z * 4 + s),
        pz - z + 0.12 * Math.sin(x * 6),
      ) / width;
    if (d < 1.81)
      h = Math.max(
        h,
        0.27 + size * Math.max(0, 1 - d * 0.56) ** 1.17 + wave * 1.47,
      );
  }
  const coast =
    Math.hypot(x / 10.58, z / 7.26) +
    wave * 0.29 +
    Math.sin(x * 1.12 + z * 0.44 + s) * 0.043;
  h -= 5.7 * Math.max(0, coast - 0.817);
  for (let [cx, cz] of g.sites) {
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < 2.1) h = 0.34 + (h - 0.34) * math.smoothstep((d - 0.8) / 1.3);
  }
  return h;
}
function dress({ request: { map, battle }, ground: g }) {
  const rand = rng(723 + map.id * 57 + (battle ? 9 : 0)),
    placements = [];
  function put(model, x, z, scale, yaw = 0, y = height(g, x, z)) {
    placements.push({ model, x, y, z, scale, yaw });
  }
  if (battle) {
    for (const f of battle.features) {
      const [x, z] = point(f);
      if (f.type === "wood")
        for (let a of [-1, 0, 1])
          put("pine", x + 0.33 * a, z - 0.52, 0.41 + rand() * 0.14, 0, 0.05);
      if (f.type === "rock") put("rock", x, z, 1.04);
      if (f.type === "farm") put("villa", x + 0.44, z - 0.42, 0.47);
      if (f.type === "bridge") put("bridge", x, z, 0.99);
    }
  } else {
    for (const p of map.sites) {
      put(
        p.i === 0 || p.i === 10
          ? "city"
          : ["granary", "foundry", "temple", "fort", "watch", "market"][p.kind],
        p.x,
        p.z,
        p.i % 10 ? 0.572 : 0.831,
        0.25,
      );
      for (let j = 0; j < 6; j++) {
        let a = j * 1.047 + 0.2,
          x = p.x + Math.cos(a) * 0.933,
          z = p.z + Math.sin(a) * 0.792;
        if (height(g, x, z) > 0.025)
          put(j % 2 ? "villa" : "cypress", x, z, 0.237 + rand() * 0.206, a);
      }
    }
    for (let j = 0; j < 35; j++) {
      const x = rand() * 21 - 10.5,
        z = rand() * 11 - 5.5;
      if (
        height(g, x, z) > 0.18 &&
        map.sites.every((p) => Math.hypot(x - p.x, z - p.z) > 1.2)
      )
        put("field", x, z, 0.4 + rand() * 0.46, rand() * 0.6);
    }
    for (let [x, z] of [
      [-8.9, 4.92],
      [8.7, 5.4],
      [-8.94, -4.42],
      [8.6, -5.2],
    ])
      if (height(g, x, z) < -0.15) put("ship", x, z, 0.453, 0.326, 0);
  }
  for (let j = 0; j < (battle ? 91 : 186); j++) {
    const cx = rand() * 24 - 12,
      cz = rand() * 16 - 8;
    for (let i = 0; i < 9; i++) {
      const x = cx + rand() * 1.64 - 0.82,
        z = cz + rand() * 1.21 - 0.605;
      if (
        battle
          ? Math.hypot(x, z) < 8.25
          : map.sites.some((p) => Math.hypot(x - p.x, z - p.z) < 1.19)
      )
        continue;
      const y = height(g, x, z);
      if (y < 0.11 && !battle) continue;
      const model =
        y > 1.14 || rand() < (map.biome === "desert" ? 0.83 : 0.12)
          ? "rock"
          : ["pine", "alpine"].includes(map.biome)
            ? "pine"
            : rand() < 0.55
              ? "cypress"
              : "oak";
      put(
        model,
        x,
        z,
        (0.118 + rand() * 0.239) * (battle ? 2.28 : 1),
        rand() * 6.28,
        y - (y > 1 ? 0.1 : 0.04),
      );
    }
  }
  return { placements };
}
export const artOps = [
  operation(
    "rome.catalog",
    { towns: "object", armies: "object", wilds: "object", flags: "object" },
    { objects: "object" },
    ({ towns, armies, wilds, flags }) =>
      library({ towns: { ...towns, ...flags }, armies, wilds }),
  ),
  operation("rome.light", { request: "object" }, { rig: "object" }, climateRig),
  ...Object.entries({ masonry, foundry, landscape, insignia }).map(
    ([name, make]) =>
      operation(
        "rome." + name,
        { climate: "object" },
        { models: "object" },
        ({ climate }) => ({ models: make(climate) }),
      ),
  ),
  operation("rome.relief", { request: "object" }, { ground: "object" }, relief),
  operation(
    "rome.dress",
    { request: "object", ground: "object" },
    { placements: "array" },
    dress,
  ),
  operation(
    "rome.particles",
    { definition: "object" },
    { frames: "array" },
    ({ definition }) => ({
      frames: sampleParticles(
        {
          origin: [0, 0, 0],
          definition,
          config: { seed: "bronze", tickSeconds: 1 / 30 },
          ticks: 32,
        },
        math,
      ).frames,
    }),
  ),
];
