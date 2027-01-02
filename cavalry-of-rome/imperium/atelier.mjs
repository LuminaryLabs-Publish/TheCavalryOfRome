import {landSurface, reliefAt, regionHeight} from "./landscape.mjs";
import { library, climateRig } from "./surfaces.mjs";
import { operation } from "./campaign.mjs";
import { math, sampleParticles } from "../vendor/runtime.mjs";
import { survey, landmarkFor } from "./survey.mjs";
import { point } from "./war.mjs";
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
// Profiles control the two upland chains, coastline and woodland density.
// Keep placement and relief on the same triangular sampling grid as vista.
const regions = {
  olive: {
    span: 10.1,
    depth: 6.55,
    rise: 1.62,
    count: 12,
    woods: 175,
    rock: 0.1,
    farms: 16,
  },
  alpine: {
    span: 11.1,
    depth: 7.19,
    rise: 3.68,
    count: 18,
    woods: 169,
    rock: 0.33,
    farms: 5,
  },
  pine: {
    span: 10.4,
    depth: 7.05,
    rise: 1.87,
    count: 10,
    woods: 295,
    rock: 0.08,
    farms: 9,
  },
  desert: {
    span: 11.8,
    depth: 6.94,
    rise: 1.34,
    count: 6,
    woods: 92,
    rock: 0.74,
    farms: 4,
  },
  ochre: {
    span: 10.9,
    depth: 6.78,
    rise: 1.68,
    count: 8,
    woods: 124,
    rock: 0.48,
    farms: 11,
  },
  coast: {
    span: 9.47,
    depth: 5.76,
    rise: 1.04,
    count: 8,
    woods: 161,
    rock: 0.15,
    farms: 10,
  },
};
const sq = (x) => x * x;
const clamp = (x) => Math.max(0, Math.min(1, x));
const blend = (a, b, t) => a + (b - a) * math.smoothstep(clamp(t));
function roadDistance(g, x, z) {
  let best = Infinity;
  for (const [a, b, dx, dz, inv] of g.roads) {
    const px = x - a,
      pz = z - b,
      t = clamp((px * dx + pz * dz) * inv);
    best = Math.min(best, sq(px - dx * t) + sq(pz - dz * t));
  }
  return Math.sqrt(best);
}
function relief({ request: { map, battle }, chart }) {
  const rand = rng(5253 + map.id),
    { biome } = map,
    region = regions[biome],
    peaks = [];
  for (const side of [-1, 1]) {
    const phase = rand() * Math.PI * 2;
    for (let j = 0; j < region.count; j++) {
      const t = (j + rand() * 0.75) / region.count,
        x = (t * 2 - 1) * (battle ? 14 : 9),
        z =
          side *
          ((battle ? 10.4 : region.depth * 0.79) +
            Math.sin(t * 8 + phase) * 0.86 +
            rand() * 0.81 -
            0.36),
        width = (biome === "alpine" ? 1.06 : 1.42) + rand() * 0.78;
      peaks.push([
        x,
        z,
        region.rise * (0.28 + 0.72 * rand()) * (battle && side > 0 ? 0.6 : 1),
        1 / (width * width),
      ]);
    }
  }
  const g = {
    biome,
    peaks,
    chart,
    seed: map.id,
    anchor:map.sites[1],
    ...(map.frontier?{frontier:map.frontier}:{}),
    battle: !!battle,
    palette: climates[biome],
    segments: chart.land ? 200 : battle ? 112 : 200,
    sites: map.sites.map((p) => [p.x, p.z, p.i % 10 ? 1.23 : 1.5]),
    roads: map.edges.map(([i, j]) => {
      const a = map.sites[i],
        b = map.sites[j],
        dx = b.x - a.x,
        dz = b.z - a.z;
      return [a.x, a.z, dx, dz, 1 / (dx * dx + dz * dz)];
    }),
    plots: [],
  };
  if(chart.land){
    for(const p of chart.settlements)p.y=reliefAt(chart.land,p.x,p.z);
  }
  // Reserve level terraces before meshing. Give the crop model a full grid
  // cell beyond its footprint so its foundation never hangs over a bank.
  if (!battle)
    for (let j = 0; j < 240 && g.plots.length < region.farms; j++) {
      const x = rand() * 17 - 8.5,
        z = rand() * 10 - 5,
        scale = 0.34 + rand() * 0.34,
        r = scale * 0.74 + 0.28;
      if (
        roadDistance(g, x, z) < r + 0.18 ||
        g.sites.some(([a, b, w]) => sq(x - a) + sq(z - b) < sq(w + r)) ||
        g.plots.some(([a, b, w]) => sq(x - a) + sq(z - b) < sq(w + r))
      )
        continue;
      const y = height(g, x, z);
      if (y < 0.19 || y > 0.48) continue;
      if (
        [
          [r, 0],
          [-r, 0],
          [0, r],
          [0, -r],
        ].some(([dx, dz]) => Math.abs(height(g, x + dx, z + dz) - y) > 0.17)
      )
        continue;
      g.plots.push([x, z, r, y, scale, (rand() - 0.5) * 0.75]);
    }
  return { ground: g };
}
export function height(g, x, z) {
  if (g.surfaceAt) return g.surfaceAt(x, z);
  if(g.chart?.land) {
    let y=landSurface(g.chart.land,x,z);
    for(const p of g.chart.settlements){
      const d=Math.hypot(x-p.x,z-p.z);
      if(d<p.r+.74)y=blend(p.y,y,(d-p.r)/.74);
    }
    return y;
  }
  const s = g.seed,
    b = g.biome,
    region = regions[b];
  const broad = Math.cos(x * 0.85 + s) * Math.sin(z * 0.73 - 0.27 * s),
    grain =
      0.045 * Math.sin(x * 3.8 + z * 2.1 + s) +
      0.024 * Math.sin(x * 7.3 - z * 4),
    warpX = x + 0.33 * Math.sin(z * 0.83 + s) + grain,
    warpZ = z + 0.31 * Math.cos(x * 1.17 - s) + grain,
    radius = g.battle ? Math.sqrt(x * x + z * z) : 0;
  if (g.battle && radius <= 8.16) return 0.058;
  let ridge = 0;
  for (const [px, pz, h, inv] of g.peaks) {
    const d2 = (sq((px - warpX) * 0.78) + sq(pz - warpZ)) * inv;
    if (d2 > 1) continue;
    // Isolated serrated summits, flat-topped mesas or continuous low hills.
    const shape =
      b === "alpine"
        ? 1 - Math.sqrt(d2)
        : b === "ochre"
          ? clamp(1.45 - d2 * 1.95)
          : b === "desert"
            ? clamp(1.76 - d2 * 2.2)
            : sq(1 - d2);
    ridge = Math.max(ridge, h * shape);
  }
  let valley =
    0.314 + 0.089 * broad + grain + 0.052 * Math.cos(x * 0.61 - z * 0.82 + s);
  if (b === "desert")
    valley +=
      0.158 *
      sq(
        0.5 +
          0.5 * Math.sin(2.87 * x + 0.72 * z + 1.94 * Math.sin(0.83 * z + s)),
      );
  if (b === "pine") valley += 0.116 * Math.cos(z * 0.73 + x * 0.87 + s);
  if (b === "alpine")
    ridge += 0.092 * Math.abs(Math.sin(3.6 * warpX + warpZ * 2.04)) * ridge;
  if (g.battle) {
    const roll = 0.18 + (0.26 + 0.21 * broad + grain) * region.rise;
    let y = blend(
      0.058,
      roll + ridge + Math.max(0, valley - 0.25),
      (radius - 8.16) / 2.42,
    );
    if (g.chart.channel.length && Math.abs(z) < 2.4)
      y = blend(0.058, y, (Math.abs(z) - 1.24) / 1.16);
    for (const p of g.chart.settlements) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r + 0.7) y = blend(p.y, y, (d - p.r) / 0.7);
    }
    return blend(0.058, y, (radius - 8.16) / 0.49);
  }
  // Headlands bend with longitude. Deep inlets distinguish the straits,
  // the riverlands and the peninsula even without color or scenery.
  const u = warpX / region.span,
    bend = b === "coast" ? 1.24 : b === "olive" ? 0.84 : 0.45,
    v = (warpZ + bend * Math.sin(u * 3.96 + s)) / region.depth,
    shelf = Math.sqrt(u * u + v * v);
  let bank = shelf + 0.047 * Math.sin(x * 1.27 + z * 0.62 + s) + grain * 0.68;
  if (b === "coast")
    bank +=
      0.155 * Math.sin(x * 0.95 - z * 0.42 + s) +
      0.086 * Math.cos(2.13 * z - x * 0.85);
  if (b === "pine")
    bank +=
      0.49 *
      clamp(1 - Math.abs(x - 1.51 * Math.sin(z + s) - s + 5) * 0.66) *
      clamp(Math.abs(z) * 0.28);
  if (b === "desert") bank -= 0.087 * Math.sin(2.73 * u + s);
  let h =
    valley +
    ridge * clamp((1.15 - bank) * 3.4) -
    5.6 * Math.max(0, bank - 0.91);
  const relief=regionHeight(g,x,z);
  if(g.frontier){
    const edge=Math.min(17-Math.abs(x),14.5-Math.abs(z));
    h=blend(relief,Math.max(.18,relief*.57+.22+ridge*.64),edge/1.8);
    if(edge<1.8)return h;
  } else if(b!=="coast") {
    const outside=clamp((bank-.79)/.39);
    h=blend(Math.max(.17,valley*.66+relief*.23+ridge*.75),.34+relief*.56+ridge*.78,outside);
  }
  // The animated path deviates from the straight chord by at most .129.
  // Grade a broad roadbed, then level each settlement across its entire base.
  const road = roadDistance(g, x, z);
  if (road < 1.03) h = blend(0.327 + 0.036 * broad, h, (road - 0.39) / 0.64);
  for (const [a, d, w] of g.sites) {
    const dist = sq(x - a) + sq(z - d);
    if (dist <= w * w) return 0.34;
    if (dist < sq(w + 0.45)) h = blend(0.34, h, (Math.sqrt(dist) - w) / 0.45);
  }
  for (const [a, d, w, y] of g.plots) {
    const dist = sq(x - a) + sq(z - d);
    if (dist <= w * w) return y;
    if (dist < sq(w + 0.35)) h = blend(y, h, (Math.sqrt(dist) - w) / 0.35);
  }
  return h;
}
// Interpolate the same two triangles as the Nexus terrain mesh. Sampling the
// continuous analytic height alone leaves roots airborne on sharp ridges.
export function groundContact(g, x, z) {
  if (g.surfaceAt) return g.surfaceAt(x, z);
  const n = g.segments,
    u = ((x + 17) * n) / 34,
    v = ((z + 14.5) * n) / 29,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    at = (p, q) => height(g, (p * 34) / n - 17, (q * 29) / n - 14.5);
  return a + b <= 1
    ? at(i, j) * (1 - a - b) + at(i + 1, j) * a + at(i, j + 1) * b
    : at(i + 1, j + 1) * (a + b - 1) +
        at(i + 1, j) * (1 - b) +
        at(i, j + 1) * (1 - a);
}
function dress({ request: { map, battle }, ground: g }) {
  const rand = rng(723 + map.id * 57 + (battle ? 9 + g.chart.seed * 411 : 0)),
    placements = [],
    region = regions[g.biome],
    forest = ["pine", "alpine"].includes(g.biome),
    desert = g.biome === "desert";
  const tree = () =>
    forest ? "pine" : rand() < (desert ? 0.19 : 0.62) ? "oak" : "cypress";
  const put = (model, x, z, scale, yaw, y) =>
    placements.push({ model, x, y:g.chart.land ? groundContact(g,x,z) : y, z, scale, yaw });
  const occupied = [];
  if (battle) {
    for (const { model, x, z, scale, yaw, r } of g.chart.settlements) {
      put(model, x, z, scale, yaw, groundContact(g, x, z));
      occupied.push([x, z, r]);
    }
    // Tactical features occupy the outer half of their hex. Keep the center
    // clear for the formation disc and the road itself clear for movement.
    for (const f of battle.features) {
      const [x, z] = point(f);
      if (f.type === "wood")
        for (const a of [-1, 0, 1])
          put(
            tree(),
            x + 0.32 * a,
            z - 0.653 + 0.102 * Math.abs(a),
            0.274 + 0.114 * rand(),
            rand() * 6.28,
            0.058,
          );
      if (f.type === "rock") put("rock", x, z, 0.94, rand() * 6.28, 0.058);
      if (f.type === "farm")
        put("villa", x + 0.35, z - 0.41, 0.315, 0.22, 0.058);
      if (f.type === "bridge") put("bridge", x, z, 0.942, 0, 0.058);
    }
  } else {
    for (const p of map.sites) {
      const city = p.i % 10 === 0;
      put(landmarkFor(p), p.x, p.z, city ? 0.831 : 0.572, 0.25, 0.34);
      // Gates, roads and signposts remain visible from the command camera.
      const start = rand() * Math.PI,
        dist = city ? 1.116 : 0.906;
      for (let j = 0; j < 9; j++) {
        const a = start + j * 2.39996,
          x = p.x + Math.cos(a) * dist,
          z = p.z + Math.sin(a) * dist;
        if (z > p.z + 0.54 && Math.abs(x - p.x) < 0.59) continue;
        const house = j < 3,
          scale = house ? 0.183 + rand() * 0.051 : 0.18 + rand() * 0.117;
        const r = house ? scale * 1.16 : scale * 0.6;
        if (
          roadDistance(g, x, z) < 0.224 + r ||
          occupied.some(([a, b, w]) => sq(x - a) + sq(z - b) < sq(w + r))
        )
          continue;
        occupied.push([x, z, r]);
        put(
          house ? "villa" : tree(),
          x,
          z,
          scale,
          0.25,
          groundContact(g, x, z),
        );
      }
    }
    for (const [x, z, r, y, scale, yaw] of g.plots)
      put("field", x, z, scale, yaw, y);
    const count = g.biome === "coast" ? 7 : 4;
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.41) * Math.PI * 2) / count;
      for (let j = 0; j < 10; j++) {
        const d = 0.86 + j * 0.056,
          x = region.span * d * Math.cos(a),
          z = region.depth * d * Math.sin(a);
        if (
          [
            [-0.74, 0],
            [0.74, 0],
            [0, 0.51],
            [0, -0.51],
            [0, 0],
          ].some(([dx, dz]) => groundContact(g, x + dx, z + dz) > -0.16)
        )
          continue;
        put("ship", x, z, 0.41 + rand() * 0.105, 0.53 * Math.cos(a), 0);
        break;
      }
    }
  }
  const density = battle ? Math.round(region.woods * 0.68) : region.woods;
  for (let j = 0; j < density; j++) {
    const cx = rand() * 24 - 12,
      cz = rand() * (battle ? 22 : 15) - (battle ? 11 : 7.5);
    for (let i = 0; i < 10; i++) {
      const x = cx + rand() * 1.85 - 0.925,
        z = cz + rand() * 1.53 - 0.765;
      const scale = (0.141 + rand() * 0.255) * (battle ? 2.03 : 1),
        r = scale * 0.42;
      if (
        battle
          ? x * x + z * z < sq(8.38 + r) ||
            (g.chart.channel.length && Math.abs(z) < 1.34 + r) ||
            g.chart.routes.some((path) =>
              path.some(([a, b]) => sq(x - a) + sq(z - b) < sq(0.41 + r)),
            )
          : roadDistance(g, x, z) < 0.218 + scale * 0.82 ||
            g.sites.some(
              ([a, b, w]) => sq(x - a) + sq(z - b) < sq(w + r * 0.79),
            ) ||
            g.plots.some(
              ([a, b, w]) => sq(x - a) + sq(z - b) < sq(w + r * 0.54),
            )
      )
        continue;
      const y = groundContact(g, x, z);
      if (
        (!g.chart.land && y < 0.116) ||
        occupied.some(([a, b, w]) => sq(x - a) + sq(z - b) < sq(w + r))
      )
        continue;
      occupied.push([x, z, r]);
      const rock = y > (battle ? (g.chart.land&&g.biome!=="alpine"?2.55:1.93) : 1.14) || rand() < region.rock;
      put(
        rock ? "rock" : tree(),
        x,
        z,
        scale,
        rand() * 6.28,
        y - (rock ? 0 : 0.009),
      );
    }
  }
  return { placements };
}
// Cluster by tree line, ditch and field margin. Never scatter over a route,
// beneath a formation or inside a ford.
function margins({ ground: g, placements }) {
  const clumps = [],
    rand = rng(2718 + g.chart.seed);
  const cells = g.chart.cells;
  function grow(x, z, size, kind) {
    if (Math.abs(x) > 15 || Math.abs(z) > 12) return;
    if (
      !g.battle &&
      (roadDistance(g, x, z) < 0.19 ||
        g.sites.some(([u, v, r]) => Math.hypot(u - x, v - z) < r * 0.67))
    )
      return;
    const y = groundContact(g, x, z);
    if ((!g.battle && y < 0.13) || y > 1.19) return;
    clumps.push([x, y, z, size, kind]);
  }
  for (const p of placements) {
    if (!["pine", "oak", "cypress", "rock"].includes(p.model)) continue;
    const k = 0.5 + rand();
    for (let j = 0; j < 3; j++) {
      const a = k + j * 1.63,
        r = p.scale * (0.59 + rand() * 0.38);
      const x = p.x + Math.cos(a) * r,
        z = p.z + Math.sin(a) * r;
      if (g.battle && Math.hypot(x, z) < 8.2) continue;
      grow(
        x,
        z,
        (0.08 + rand() * 0.07) * (g.battle ? 1.23 : 0.82),
        rand() < 0.23 ? 2 : 0,
      );
    }
  }
  for (const {
    xy: [x, z],
    type,
  } of cells) {
    if (["bridge", "road", "river"].includes(type)) continue;
    for (let i = 0; i < 4; i++) {
      const a =
        (Math.PI / 3) * (0.5 + Math.floor(rand() * 6)) + (rand() - 0.5) * 0.29;
      const r = 0.736 + rand() * 0.091;
      grow(
        x + Math.cos(a) * r,
        z + Math.sin(a) * r,
        0.074 + rand() * 0.091,
        rand() < 0.36 ? 2 : 0,
      );
    }
  }
  for (const [x, z, w] of g.chart.channel) {
    if (
      Math.abs(x) > 11 ||
      rand() < 0.51 ||
      cells.some((c) => c.type === "bridge" && Math.abs(c.xy[0] - x) < 0.69)
    )
      continue;
    grow(
      x,
      z + (rand() < 0.5 ? -1 : 1) * (w + 0.069),
      0.116 + rand() * 0.063,
      1,
    );
  }
  return { clumps };
}
export const artOps = [
  operation(
    "rome.meadow",
    { ground: "object", placements: "array" },
    { clumps: "array" },
    margins,
  ),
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
  operation("rome.survey", { request: "object" }, { chart: "object" }, survey),
  operation(
    "rome.relief",
    { request: "object", chart: "object" },
    { ground: "object" },
    relief,
  ),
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
