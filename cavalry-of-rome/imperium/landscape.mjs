// The source and the order grid use different forward axes. Convert once in the survey.
import { originalWorldHeight } from "../tactical/terrain-world.mjs";
import { surface } from "./frontier-map.mjs";
import { hexes, point, mapFor } from "./war.mjs";
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * smooth(t);
export function original(land, x, z) {
  const { cx, cz, c, s, unit } = land;
  if (land.frontier) {
    const { seed, x: i, z: j } = land.frontier;
    return (
      surface(seed, i, j, (cx + x / 9 + 17) / 34, (cz + z / 9 + 14.5) / 29) *
      520
    );
  }
  return originalWorldHeight(
    cx - unit * (s * x + c * z),
    cz + unit * (c * x - s * z),
  );
}
export function reliefAt(land, x, z) {
  const change = (original(land, x, z) - land.origin) / land.unit;
  // Keep the original profile through the field. Compress distant extremes for the commander camera.
  const hill = change * land.gain;
  let h = 0.26 + 2.25 * Math.tanh(hill / 2.25);
  if (land.wet)
    h = lerp(Math.abs(z) < 0.78 ? -0.035 : 0.058, h, (Math.abs(z) - 0.8) / 1.7);
  return h;
}
export function landSurface(land, x, z) {
  // Small stone plinths support tactical figures. The spaces between them follow the hillside.
  let y = reliefAt(land, x, z);
  const r = Math.round(-z / 1.5),
    q = Math.round(x / Math.sqrt(3) - r / 2);
  const cell = land.cells[land.index[(r + 4) * 9 + q + 4]];
  if (cell && cell.r === r && cell.q === q && cell.type !== "river") {
    const d = Math.hypot(x - cell.x, z - cell.z);
    if (d < 0.862) y = lerp(cell.h, y, (d - 0.5) / 0.362);
  }
  return y;
}
function sample({ request, tibur }) {
  const { chapter, target, features } = request;
  const front = request.frontier;
  const site = request.site || mapFor(chapter).sites[target],
    t = mapFor(0).sites[1];
  const first = !front && chapter === 0 && target === 1;
  const { x: cx, z: cz } = front
    ? site
    : storyPoint(chapter, site.x, site.z, first ? tibur : null, t);
  const bearing = first ? tibur.bearing : chapter * 2.4 + target * 0.617;
  const road = first ? tibur.road : [];
  const gain = [
    0.68, 0.44, 0.57, 0.74, 0.5, 0.53, 0.7, 0.48, 0.61, 0.43, 0.52, 0.58,
  ][chapter];
  const land = {
    enabled: true,
    revision: 1,
    key: chapter + "/" + target,
    cx,
    cz,
    c: Math.cos(bearing),
    s: Math.sin(bearing),
    unit: 58,
    gain,
    origin: 0,
    ...(front ? { frontier: front } : {}),
    wet: features.some((f) => f.type === "river"),
    road,
    cells: [],
    index: Array(81).fill(-1),
  };
  land.origin = original(land, 0, 0);
  for (const { q, r } of hexes(4)) {
    const [x, z] = point({ q, r }),
      base = original(land, x, z);
    const type = features.find((f) => f.q === q && f.r === r)?.type || "field";
    const h = type === "bridge" ? 0.058 : reliefAt(land, x, z);
    land.index[(r + 4) * 9 + q + 4] = land.cells.length;
    land.cells.push({ q, r, x, z, h, base, type });
  }
  return { land };
}
export const landscapeOp = {
  id: "rome.original",
  version: "1",
  pure: true,
  inputs: { request: "object", tibur: "object" },
  outputs: { land: "object" },
  execute: sample,
};

// A chapter is a survey frame on the same 18k world. The first curve control
// and the site origin are shared by the strategic overview and the battle.
const centers = [
  [1203.3166666666664, 2363.85],
  [-3920, 3220],
  [530, 4350],
  [-3280, -3050],
  [3420, 890],
  [-530, 1850],
  [3710, -4460],
  [4480, 2940],
  [-1160, -3660],
  [-4020, 1200],
  [1080, -3720],
  [2450, 3260],
];
export function storyPoint(chapter, x, z, tibur, t) {
  const center = chapter === 0 && tibur ? [tibur.x, tibur.z] : centers[chapter];
  return {
    x: center[0] + (x - (chapter ? 0 : t.x)) * 385,
    z: center[1] + (z - (chapter ? 0 : t.z)) * 385,
  };
}
export function regionHeight(g, x, z) {
  if (g.frontier) {
    const f = g.frontier;
    return (
      0.72 + surface(f.seed, f.x, f.z, (x + 17) / 34, (z + 14.5) / 29) * 0.94
    );
  }
  const p = storyPoint(g.seed, x, z, null, g.anchor);
  return 0.92 + originalWorldHeight(p.x, p.z) / 300;
}
export function validLand(land, s, features) {
  if (!land) return true;
  if (
    land.revision !== 1 ||
    land.key !== s.chapter + "/" + s.target ||
    !land.enabled ||
    !Array.isArray(land.index) ||
    land.index.length !== 81 ||
    land.unit !== 58 ||
    ![land.cx, land.cz, land.c, land.s, land.origin, land.gain].every(
      Number.isFinite,
    ) ||
    !Array.isArray(land.road) ||
    land.road.length > 128 ||
    !land.road.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((v) => Number.isFinite(v) && Math.abs(v) < 20),
    ) ||
    !Array.isArray(land.cells) ||
    land.cells.length !== 61
  )
    return false;
  if (
    !!land.frontier !== !!s.frontier ||
    (land.frontier &&
      ["seed", "x", "z"].some(
        (k) => land.frontier[k] !== s.frontier.war.sector[k],
      ))
  )
    return false;
  const heights = new Map(features.map((f) => [f.q + "," + f.r, f.type]));
  return land.cells.every((cell, i) => {
    const { q, r, h, base, x, z, type } = cell;
    return (
      Number.isFinite(base) &&
      Number.isFinite(h) &&
      Math.abs(h) < 3 &&
      land.index[(r + 4) * 9 + q + 4] === i &&
      type === (heights.get(q + "," + r) || "field") &&
      Math.abs(x - Math.sqrt(3) * (q + r / 2)) < 1e-6 &&
      Math.abs(z + 1.5 * r) < 1e-6
    );
  });
}
