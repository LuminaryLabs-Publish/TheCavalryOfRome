// World units are the 58 metre survey step. The strategic map is only a chart.
import { originalWorldHeight } from "../tactical/terrain-world.mjs";
import { landSurface, storyPoint } from "./landscape.mjs";
import { digest, surface, neighbors } from "./frontier-map.mjs";
import { survey } from "./survey.mjs";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
export const project = (p, x, z) => [
  p.x - p.s * x - p.c * z,
  p.z + p.c * x - p.s * z,
];
export const local = (p, x, z) => [
  -p.s * (x - p.x) + p.c * (z - p.z),
  -p.c * (x - p.x) - p.s * (z - p.z),
];
export function rideSlot(state) {
  return state.frontier ? "rome.ride.frontier.1" : "rome.ride.1";
}
export function startAt(site) {
  const [x, z] = project(site, 0, 5.5);
  return {
    x,
    z,
    yaw: Math.atan2(site.c, -site.s),
    pitch: 0.54,
    distance: 6.9,
    travel: 0,
  };
}
export function streamDistricts(game, world) {
  const regions = new Map([[world.frame.id, world]]);
  async function load(key) {
    let result = regions.get(key.id);
    if (!result) result = await game.ridingGround(key);
    regions.delete(key.id);
    regions.set(key.id, result);
    while (regions.size > 9) {
      const oldest = [...regions.keys()].find((k) => k !== world.frame.id);
      regions.delete(oldest);
    }
    return result;
  }
  async function prepare(tx, tz) {
    const frameSet = new Map(),
      n = world.profile.size;
    for (const i of [-12, n + 12])
      for (const j of [-12, n + 12]) {
        const k = district(world, tx * n + i, tz * n + j);
        if (k && !frameSet.has(k.id)) frameSet.set(k.id, await load(k));
      }
    return patchAt(world, tx, tz, [...frameSet.values()]);
  }
  return {
    prepare,
    regions,
    here: (x, z) => regions.get(district(world, x, z)?.id),
  };
}
export function crossings(world, map) {
  if (!world.home) return [];
  return Object.keys(neighbors).map((side, i) => {
    const border = map.frontier.borders[side];
    const [x, z] = map.approaches[i].at(-1);
    return {
      x: x * 9,
      z: z * 9,
      name: side[0].toUpperCase() + side.slice(1) + " road",
      side,
      cost: border.cost,
    };
  });
}
export function waterAt(sites, x, z) {
  for (const s of sites) {
    if (!s.land?.wet || Math.abs(x - s.x) > 8.7 || Math.abs(z - s.z) > 8.7)
      continue;
    const [u, v] = local(s, x, z);
    if (Math.abs(v) > 0.62 || Math.abs(u) > 8.3) continue;
    if (
      s.land.cells.some((c) => c.type === "bridge" && Math.abs(u - c.x) < 0.62)
    )
      continue;
    return true;
  }
  return false;
}
function trace(roads, points, width) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      [x, z] = points[i],
      u = x - a,
      v = z - b;
    if (u * u + v * v > 1e-9)
      roads.push({ a, b, u, v, width, inv: 1 / (u * u + v * v) });
  }
}
function chartSite(map, land, roads, frame) {
  const i = Number(land.key.split("/")[1]),
    p = map.sites[i];
  const site = {
    i,
    region: map.region,
    key: frame.id,
    x: frame.x + (map.frontier ? land.cx * 9 : land.cx / 58 - frame.a),
    z: frame.z + (map.frontier ? land.cz * 9 : land.cz / 58 - frame.b),
    base: (land.origin / 58) * 0.61,
    c: land.c,
    s: land.s,
    name: p.name,
    land,
  };
  const features = land.cells.filter((v) => v.type !== "field");
  const { chart } = survey({
    request: { map, battle: { target: i, land, features } },
  });
  const road = chart.routes[0] ?? [
    [0, 6],
    [0, -6],
  ];
  site.ends = [road[0], road.at(-1)].map((v) => project(site, ...v));
  for (const line of chart.routes)
    trace(
      roads,
      line.map((v) => project(site, ...v)),
      0.43,
    );
  site.pads = chart.settlements.map((p) => {
    const [x, z] = project(site, p.x, p.z);
    return { ...p, x, z, y: site.base + landSurface(land, p.x, p.z) - 0.26 };
  });
  return site;
}
function atlas({ request, profile }) {
  if (
    profile.revision !== 2 ||
    profile.size !== 16 ||
    profile.steps !== 48 ||
    profile.radius !== 2 ||
    ![profile.walk, profile.gallop, profile.contact].every(
      (x) => Number.isFinite(x) && x > 0 && x < 14,
    )
  )
    throw Error("Invalid riding profile");
  const { map, lands, home } = request;
  const f = map.frontier;
  const grid = profile.frames;
  if (
    grid.length !== 12 ||
    new Set(grid.map((v) => v.join())).size !== 12 ||
    !grid.every((v) => v.length === 2 && v.every(Number.isInteger))
  )
    throw Error("Invalid theater layout");
  const [rx, rz] = f ? [f.x - home.x, f.z - home.z] : grid[map.id];
  const center = storyPoint(map.id, 0, 0, null, map.sites[1]);
  const frame = {
    id: rx + "/" + rz,
    rx,
    rz,
    x: rx * (f ? 306 : 176),
    z: rz * (f ? 261 : 128),
    a: center.x / 58,
    b: center.z / 58,
    chapter: map.id,
    biome: map.biome,
    name: map.region,
  };
  const roads = [],
    sites = lands.map((land) => chartSite(map, land, roads, frame));
  if (sites.length !== 10) throw Error("Missing province");
  const base = map.sites[0],
    scale = f ? 9 : 385 / 58;
  const camp = {
    i: 0,
    x: frame.x + base.x * scale,
    z: frame.z + base.z * scale,
    s: 0,
    c: -1,
    name: base.name,
    region: map.region,
    key: frame.id,
    pads: [],
    ends: [],
  };
  camp.base = baseHeight({ frame, home }, camp.x, camp.z);
  camp.pads.push({
    model: "city",
    scale: 1.3,
    y: camp.base,
    x: camp.x,
    z: camp.z,
    r: 1.86,
    yaw: 0.41,
  });
  sites.unshift(camp);
  // Discard peripheral decoration when two authored perimeters overlap. Keep the actual tactical grid intact.
  for (const a of sites)
    a.pads = a.pads.filter((p) =>
      sites.every((b) => a === b || Math.hypot(b.x - p.x, b.z - p.z) > 8 + p.r),
    );
  const point = (s) => [s.x, s.z];
  function exit(s, b) {
    if (!s.ends.length) return point(s);
    const score = ([x, z]) => Math.hypot(b.x - x, b.z - z);
    return score(s.ends[0]) < score(s.ends[1]) ? s.ends[0] : s.ends[1];
  }
  for (const [a, b] of map.edges) {
    const u = sites[a],
      v = sites[b];
    trace(roads, [exit(u, v), exit(v, u)], 0.46);
  }
  if (f) {
    for (const path of map.approaches)
      trace(
        roads,
        path.map(([x, z]) => [frame.x + x * 9, frame.z + z * 9]),
        0.55,
      );
  } else {
    for (const [i, j] of grid) {
      if (Math.abs(i - rx) + Math.abs(j - rz) !== 1) continue;
      const x = (rx + i) * 88,
        z = (rz + j) * 64;
      const town = sites.reduce((a, b) =>
        Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b,
      );
      trace(roads, [exit(town, { x, z }), [x, z]], 0.52);
    }
  }
  return {
    world: {
      profile,
      sites,
      roads,
      frame,
      home,
      biome: map.biome,
      seed: home?.seed ?? 1233,
      key: f ? "front/" + f.seed + "/" + f.x + "/" + f.z : "story/" + map.id,
    },
  };
}
export function district(world, x, z) {
  const f = world.home,
    rx = Math.floor(x / (f ? 306 : 176) + 0.5),
    rz = Math.floor(z / (f ? 261 : 128) + 0.5);
  const chapter = world.profile.frames.findIndex(
    ([i, j]) => i === rx && j === rz,
  );
  return f || chapter !== -1
    ? { id: rx + "/" + rz, x: rx, z: rz, chapter }
    : null;
}
export function patchAt(world, tx, tz, regions = [world]) {
  const { profile, home, seed } = world,
    { size } = profile;
  const x = tx * size,
    z = tz * size,
    lo = x - 2,
    hi = x + size + 2,
    bottom = z - 2,
    top = z + size + 2;
  const sites = regions.flatMap((r) =>
    r.sites.filter(
      (s) =>
        s.x >= lo - 14 &&
        s.x <= hi + 14 &&
        s.z >= bottom - 14 &&
        s.z <= top + 14,
    ),
  );
  const roads = regions.flatMap((r) =>
    r.roads.filter(
      ({ a, b, u, v }) =>
        Math.min(a, a + u) < hi &&
        Math.max(a, a + u) > lo &&
        Math.min(b, b + v) < top &&
        Math.max(b, b + v) > bottom,
    ),
  );
  const frames = regions
    .map((r) => r.frame)
    .sort((a, b) => a.rx - b.rx || a.rz - b.rz);
  const frame = frames.find((f) => f.id === district(world, x + 8, z + 8)?.id);
  return {
    x,
    z,
    tx,
    tz,
    sites,
    roads,
    frames,
    home,
    biome: frame?.biome ?? "olive",
    seed,
    profile,
  };
}
function baseHeight(p, x, z) {
  if (p.home) {
    return (
      ((surface(p.home.seed, p.home.x, p.home.z, x / 306 + 0.5, z / 261 + 0.5) *
        520) /
        58) *
      0.61
    );
  }
  // Authored survey frames overlap in source space. Place them in distinct regions, then
  // blend into the same underlying ridges outside the outermost town on each approach.
  const common = () => (originalWorldHeight(x * 58, z * 58) / 58) * 0.61;
  for (const f of p.frames ?? [p.frame]) {
    const dx = x - f.x,
      dz = z - f.z;
    const k = Math.max((Math.abs(dx) - 66) / 21, (Math.abs(dz) - 43) / 20);
    if (k < 1) {
      const h =
        (originalWorldHeight((f.a + dx) * 58, (f.b + dz) * 58) / 58) * 0.61;
      return k <= 0 ? h : mix(h, common(), smooth(k));
    }
  }
  return common();
}
export function footpath(roads, x, z) {
  let d = 1e4;
  for (const { a, b, u, v, inv, width } of roads) {
    const dx = x - a,
      dz = z - b,
      t = clamp((dx * u + dz * v) * inv, 0, 1);
    const r = ((dx - u * t) ** 2 + (dz - v * t) ** 2) / (width * width);
    d = Math.min(d, r);
  }
  return 1 - smooth((d - 0.36) / 1.32);
}
export function sampleHeight(p, x, z) {
  let y = baseHeight(p, x, z),
    mass = 1;
  // Symmetric weights make adjacent slopes meet without overwriting either
  // site's surveyed grid. The last playable corner is at radius 4√3.
  for (const s of p.sites) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d >= 13) continue;
    if (s.land && d < 9.5) {
      const [a, b] = local(s, x, z),
        h = s.base + landSurface(s.land, a, b) - 0.26;
      if (d <= 7) return h;
      const weight = smooth((9.5 - d) / 2.5);
      const factor = weight / Math.max(1e-10, 1 - weight);
      y += factor * h;
      mass += factor;
    }
  }
  y /= mass;
  for (const s of p.sites) {
    if (Math.abs(x - s.x) > 13 || Math.abs(z - s.z) > 13) continue;
    for (const pad of s.pads) {
      const gap = Math.hypot(x - pad.x, z - pad.z);
      if (gap < pad.r + 0.68)
        y = mix(y, pad.y, smooth((pad.r + 0.68 - gap) / 0.68));
    }
  }
  return y;
}
// Sample a one-vertex apron using global lattice coordinates. Both sides
// compute the same derivatives, including on negative-index tile boundaries.
function terrain({ patch: p }) {
  const { steps: n, size } = p.profile,
    delta = size / n;
  const apron = [],
    h = [],
    normal = [],
    trail = [],
    water = [];
  for (let j = -1; j <= n + 1; j++)
    for (let i = -1; i <= n + 1; i++)
      apron.push(
        sampleHeight(p, (p.tx * n + i) * delta, (p.tz * n + j) * delta),
      );
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const k = (j + 1) * (n + 3) + i + 1;
      const dx = apron[k - 1] - apron[k + 1],
        dz = apron[k - n - 3] - apron[k + n + 3],
        dy = delta * 2;
      const length = Math.hypot(dx, dy, dz);
      normal.push(dx / length, dy / length, dz / length);
      water.push(
        Number(
          waterAt(p.sites, (p.tx * n + i) * delta, (p.tz * n + j) * delta),
        ),
      );
      h.push(apron[k]);
      trail.push(
        footpath(p.roads, (p.tx * n + i) * delta, (p.tz * n + j) * delta),
      );
    }
  if (!h.every(Number.isFinite)) throw Error("Missing terrain sample");
  return { mesh: { n, delta, x: p.x, z: p.z, h, normal, trail, water } };
}
export function ground(mesh, x, z) {
  const { n, h, delta } = mesh;
  const u = clamp((x - mesh.x) / delta, 0, n),
    v = clamp((z - mesh.z) / delta, 0, n);
  const i = Math.min(n - 1, Math.floor(u)),
    j = Math.min(n - 1, Math.floor(v)),
    k = j * (n + 1) + i,
    a = u - i,
    b = v - j;
  return a + b <= 1
    ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + n + 1] * b
    : h[k + n + 2] * (a + b - 1) + h[k + 1] * (1 - b) + h[k + n + 1] * (1 - a);
}
export function wayside({ patch: p, mesh }) {
  const places = [],
    size = p.profile.size;
  const inside = (x, z) =>
    x >= p.x && x < p.x + size && z >= p.z && z < p.z + size;
  const put = (model, x, z, scale, yaw, r, extra = {}) => {
    if (inside(x, z))
      places.push({
        model,
        x,
        z,
        scale,
        yaw,
        y: ground(mesh, x, z),
        r,
        ...extra,
      });
  };
  const biomeAt = (x, z) => {
    const id = district(p, x, z)?.id;
    return p.frames.find((f) => f.id === id)?.biome ?? "olive";
  };
  const species = (b) => (b === "pine" || b === "alpine" ? "pine" : "cypress");
  for (const s of p.sites) {
    const rotation = Math.atan2(-s.c, -s.s),
      tree = species(biomeAt(s.x, s.z));
    for (const a of s.pads)
      put(a.model, a.x, a.z, a.scale, a.yaw + rotation, a.r * 0.74);
    for (const a of s.land?.cells ?? []) {
      const [x, z] = project(s, a.x, a.z);
      if (a.type === "rock") put("rock", x, z, 0.94, rotation, 0.45);
      if (a.type === "farm")
        put(
          "villa",
          ...project(s, a.x + 0.35, a.z - 0.41),
          0.315,
          rotation + 0.22,
          0.28,
        );
      if (a.type === "wood")
        for (const i of [-1, 0, 1])
          put(
            tree,
            ...project(s, a.x + i * 0.32, a.z - 0.65 + Math.abs(i) * 0.1),
            0.4,
            rotation + i,
            0.12,
          );
      if (a.type === "bridge") put("bridge", x, z, 0.942, rotation, 0);
    }
    put("enemy", ...project(s, s.i ? 1.18 : 2.2, -1.4), 0.65, rotation, 0, {
      flag: s.i,
      region: s.key,
    });
  }
  // A grove spans nine units. Sector widths and depths are exact multiples,
  // so recentering at a war boundary never moves the candidate trees.
  const ox = (p.home?.x ?? 0) * 34,
    oz = (p.home?.z ?? 0) * 29;
  for (let i = Math.floor(p.x / 9); i * 9 < p.x + size; i++)
    for (let j = Math.floor(p.z / 9); j * 9 < p.z + size; j++) {
      let seed = digest(p.seed, i + ox, j + oz, "grove");
      const rand = () =>
        (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      for (let r = 0; r < 22; r++) {
        // Draw all attributes before clipping so adjacent tiles agree.
        const x = i * 9 + 9 * rand(),
          z = j * 9 + 9 * rand();
        const density = rand(),
          type = rand(),
          sizeRoll = rand(),
          yaw = rand() * 6.28,
          variant = Math.floor(rand() * 3);
        if (
          !inside(x, z) ||
          footpath(p.roads, x, z) > 0.01 ||
          p.sites.some(
            (a) =>
              Math.hypot(x - a.x, z - a.z) < 8.2 ||
              a.pads.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 0.6),
          )
        )
          continue;
        const biome = biomeAt(x, z);
        const wet =
          biome === "desert"
            ? -0.9
            : Math.sin((x + ox * 9) * 0.42 - (z + oz * 9) * 0.18) +
              Math.cos((z + oz * 9) * 0.49);
        if (wet < -0.1 && density < 0.74) continue;
        const model =
          type < 0.16 ? "rock" : type < 0.73 ? species(biome) : "oak";
        put(
          model,
          x,
          z,
          model === "rock" ? 0.22 + sizeRoll * 0.44 : 0.36 + sizeRoll * 0.58,
          yaw,
          model === "rock" ? 0.21 : 0.11,
          { tier: 0, variant },
        );
      }
    }
  return { places };
}
export const rideOps = [
  [
    "ridingGround",
    { request: "object", profile: "object" },
    { world: "object" },
    atlas,
  ],
  ["unbroken", { patch: "object" }, { mesh: "object" }, terrain],
  [
    "wayside",
    { patch: "object", mesh: "object" },
    { places: "array" },
    wayside,
  ],
].map(([name, inputs, outputs, execute]) => ({
  id: "rome." + name,
  version: "1",
  pure: true,
  inputs,
  outputs,
  execute,
}));
