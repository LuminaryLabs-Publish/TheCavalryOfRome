import * as T from "../vendor/graphics.mjs";
import { miniature, cluster } from "./cohorts.mjs";
import { provinceState } from "./settlement.mjs";
import { toWorld, rotation } from "./valley-space.mjs";
import { workAt } from "./eagles.mjs";
import { route } from "./war.mjs";
import { ribbon, sheet } from "./valley-roads.mjs";

const TAU = Math.PI * 2;
function village(kind) {
  const m = miniature(),
    { box, taper, gem } = m;
  const dark = 0x694531,
    clay = 0xc04f26,
    cream = 0xf3daa6,
    gold = 0xf3ba54;
  if (kind === "worker") {
    taper(0.72, 0, 0.265, 0, 0.32, 0.48, 0.31, 0xf4bb75);
    box(0, 0.58, 0, 0.3, 0.28, 0.24, 0x90583e);
    taper(0.18, 0, 0.78, 0, 0.52, 0.19, 0.51, 0xdca15c);
    box(-0.19, 0.39, 0.13, 0.12, 0.19, 0.28, dark);
    box(0.19, 0.39, 0.13, 0.12, 0.19, 0.28, dark);
    box(0, 0.42, 0.27, 0.49, 0.21, 0.27, 0x965b33);
    for (const x of [-0.088, 0.088]) box(x, 0.065, 0, 0.099, 0.13, 0.1, dark);
  } else if (kind === "orchard" || kind === "pines" || kind === "cedar") {
    taper(0.53, 0, 0.45, 0, 0.13, 0.96, 0.13, dark);
    if (kind === "orchard") {
      gem(0, 1.06, 0, 1.1, 0.91, 0.93, 0x63763c);
      gem(0.3, 0.9, 0.18, 0.73, 0.72, 0.8, 0x879440);
      gem(-0.29, 0.83, -0.14, 0.77, 0.63, 0.75, 0x7a8534);
    } else if (kind === "pines") {
      for (let j = 0; j < 3; j++)
        taper(
          0,
          0,
          0.79 + j * 0.3,
          0,
          0.95 - j * 0.16,
          1.09,
          0.95 - j * 0.16,
          j === 0 ? 0x1b3b2b : 0x375d42,
        );
    } else gem(0, 1.1, 0, 0.51, 2.04, 0.47, 0x445626);
  } else if (kind === "palm") {
    taper(0.56, 0, 0.82, 0, 0.15, 1.72, 0.16, dark, 0, 0, 0.095);
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8;
      box(
        -0.075 + 0.38 * Math.sin(a),
        1.69 + 0.07 * (j % 2),
        0.38 * Math.cos(a),
        0.245,
        0.08,
        0.92,
        j % 2 ? 0x718641 : 0x48643c,
        0.23,
        a,
      );
    }
    gem(-0.07, 1.55, 0, 0.29, 0.29, 0.28, gold);
  } else if (kind === "tower" || kind === "beacon") {
    const beacon = kind === "beacon";
    taper(0.75, 0, 1.02, 0, 1.27, 2.09, 1.25, cream);
    for (const y of [0.3, 1.14, 1.93]) box(0, y, 0, 1.12, 0.18, 1.12, clay);
    for (const j of [-1, 1]) box(0.38 * j, 2.22, 0.43, 0.23, 0.54, 0.22, cream);
    box(0, 0.33, 0.6, 0.44, 0.65, 0.24, dark);
    box(0, 1.53, 0.48, 0.17, 0.36, 0.12, dark);
    if (beacon) {
      gem(0, 2.38, 0, 0.58, 0.9, 0.53, 0xdb6421);
      gem(0, 2.35, 0, 0.34, 1.2, 0.46, 0xffc852);
    }
  } else if (kind === "stone") {
    for (const j of [-1, 0, 1])
      gem(
        0.38 * j,
        0.32 + 0.12 * (j === 0),
        j * j * 0.14,
        0.92,
        0.82 - 0.26 * j,
        0.78,
        0x817868,
      );
  } else if (kind === "grain") {
    for (const i of [-1, 0, 1])
      box(i * 0.31, 0, 0, 0.28, 0.038, 1.92, i === 0 ? 0xc69943 : 0xcabb62);
  } else if (kind === "ash") {
    box(0, 0.017, 0, 1.27, 0.03, 0.79, 0x483d34);
    for (const i of [-1, 1])
      box(i * 0.43, 0.26, 0, 0.11, 0.7, 0.1, 0x362e25, 0, 0, i * 0.37);
    box(0, 0.128, 0, 0.92, 0.09, 0.19, 0x584338, 0.46);
  } else if (kind === "wall") {
    for (const j of [-2, -1, 0, 1, 2]) {
      box(j * 0.26, 0.49, 0, 0.25, 1, 0.3, dark);
      taper(0, j * 0.26, 1.11, 0, 0.29, 0.24, 0.33, 0xb68d5b);
    }
    box(0, 0.72, 0.17, 1.42, 0.095, 0.08, 0xcaac87);
  } else if (kind === "silo") {
    taper(1, 0, 0.57, 0, 0.88, 1.15, 0.88, cream);
    taper(0, 0, 1.41, 0, 1.22, 0.71, 1.22, clay);
    box(0, 0.25, 0.39, 0.26, 0.5, 0.1, dark);
    for (let j = 0; j < 3; j++) gem(0.5, 0.14, j * 0.23, 0.4, 0.41, 0.4, gold);
  } else if (kind === "arch") {
    for (const x of [-0.63, 0.63]) {
      box(x, 0.86, 0, 0.4, 1.75, 0.65, cream);
      box(x, 1.5, 0, 0.52, 0.21, 0.83, 0xb29673);
      box(x, 0.27, 0, 0.5, 0.55, 0.76, 0x997c62);
    }
    box(0, 1.89, 0, 1.92, 0.55, 0.76, cream);
    box(0, 2.18, 0, 2.06, 0.15, 0.81, 0xa88352);
    box(0, 1.89, 0.395, 0.97, 0.31, 0.06, 0x965c32);
    gem(0, 2.45, 0, 0.49, 0.52, 0.41, gold);
  } else if (kind === "flag") {
    box(0, 1.04, 0, 0.056, 2.05, 0.051, dark);
    gem(0, 2.11, 0, 0.21, 0.29, 0.18, gold);
    box(0.32, 1.72, 0.01, 0.66, 0.42, 0.07, 0xaa2119);
    box(0.34, 1.72, 0.03, 0.17, 0.17, 0.09, gold);
  } else if (kind === "marker") {
    taper(0.82, 0, 0.27, 0, 0.24, 0.61, 0.24, cream);
    box(0, 0.46, 0, 0.26, 0.078, 0.26, 0xc45326);
  } else {
    const clinic = kind === "tent";
    box(0, 0.34, 0, 1.21, 0.71, 0.88, clinic ? 0xeaddb6 : cream);
    for (const i of [-1, 1])
      box(
        i * 0.34,
        0.87,
        0,
        0.82,
        0.115,
        1.02,
        clinic ? 0xf2deb9 : clay,
        0,
        0,
        -i * 0.46,
      );
    box(0, 0.23, 0.447, 0.26, 0.5, 0.06, dark);
    for (const i of [-1, 1])
      box(
        i * 0.41,
        0.47,
        0.452,
        0.22,
        0.216,
        0.046,
        clinic ? 0xb1261b : 0x5e4438,
      );
  }
  return m.finish();
}
export function settlements(parent, s, map, region, land, profile) {
  const realm = provinceState(s, map),
    batches = new Map(),
    workers = [];
  const mid = new T.Object3D();
  for (const site of region.sites) {
    const t = realm.sites[site.i],
      phase = site.i * 2.29 + map.id;
    const scale = site.scale,
      angle = rotation(site);
    const place = (kind, x, z, size, phi = 0) => {
      const [u, v] = toWorld(site, x, z),
        y = land.height(u, v);
      if (!Number.isFinite(y) || land.blocked(u, v)) return;
      if (!batches.has(kind)) batches.set(kind, []);
      batches
        .get(kind)
        .push({ x: u, y, z: v, size: size * scale, yaw: phi + angle });
    };
    if (site.i === 0) {
      place("arch", -1.7, 1.35, 0.66);
      place("flag", 1.66, 1.39, 0.96);
    } else {
      const side = site.i % 2 === 0 ? -1 : 1;
      const grove =
        profile?.field === "desert"
          ? "palm"
          : profile?.field === "scrub" || profile?.field === "rock"
            ? "stone"
            : profile?.field === "alpine" || profile?.field === "pines"
              ? "pines"
              : profile?.field === "orchard"
                ? "orchard"
                : "cedar";
      for (let i = 0; i < 12; i++) {
        const a = phase + i * 0.098;
        place(
          grove,
          Math.cos(a) * (8.27 + 0.17 * (i % 3)),
          Math.sin(a) * 8.31,
          0.37 + 0.095 * (i % 4),
          a,
        );
      }
      for (let n = 0; n < 5; n++)
        place("marker", side * 0.92, 2 + n * 1.13, 0.38);
      for (let j = 0; j < 4; j++) {
        const x = side * (3.51 + j * 0.62);
        place(
          j === 1 && t.damage ? "ash" : (j + site.i) % 3 ? "house" : "silo",
          x,
          -4.99,
          0.42,
          0.06,
        );
        if (t.stock > 0) place("grain", x, -5.88, 0.56);
      }
      if (site.i === 10 || profile?.field === "coast" || site.i % 3 === 0)
        place(
          profile?.field === "coast" ? "beacon" : "tower",
          side * 3.5,
          -3.93,
          0.53,
        );
      if (site.i === 10)
        for (const k of [-1, 1])
          for (let j = 0; j < 7; j++)
            place("wall", k * (1.35 + j * 0.85), -6.57, 0.71);
    }
    const v = workAt(s, site.i);
    if (v) place(["", "silo", "wall", "tent"][v], -1.36, -1.5, 0.99);
    if (t.repairDue) place("wall", 1.45, -1.53, 0.77);
    if (t.roman || t.truceUntil >= s.day) {
      place("flag", -1.31, 1.24, 0.79);
      for (let i = 0; i < Math.min(t.labor, t.damage ? 2 : 6); i++) {
        workers.push({
          site,
          angle,
          phase: i * 2 + phase,
          offset: 1.75 + i * 0.095,
        });
      }
    }
  }
  for (const [kind, at] of batches) {
    const mesh = cluster(parent, village(kind), at.length);
    at.forEach(({ x, y, z, size, yaw }, i) => {
      mid.position.set(x, y - 0.009, z);
      mid.rotation.set(0, yaw, 0);
      mid.scale.setScalar(size);
      mid.updateMatrix();
      mesh.setMatrixAt(i, mid.matrix);
    });
    mesh.computeBoundingSphere();
  }
  if (!workers.length) return () => {};
  const mesh = cluster(parent, village("worker"), workers.length);
  mesh.frustumCulled = false;
  let last = -1e6;
  function animate(now, low) {
    if (now - last < (low ? 180 : 60)) return;
    last = now;
    workers.forEach(({ site, phase, offset, angle }, i) => {
      const k = now * 0.00032 + phase,
        [x, z] = toWorld(site, offset * Math.cos(k), offset * Math.sin(k));
      mid.position.set(
        x,
        land.height(x, z) + 0.01 * Math.abs(Math.cos(k * 19)),
        z,
      );
      mid.rotation.set(0, angle - k, 0);
      mid.scale.setScalar(0.28 * site.scale);
      mid.updateMatrix();
      mesh.setMatrixAt(i, mid.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  animate(0, false);
  return animate;
}

// Clipped Voronoi cells around campaign flags stay independent of the ten
// original landscape districts. Highlight only the area the order controls.
function perimeter(p, sites) {
  let poly = Array.from({ length: 22 }, (_, i) => {
    const t = (i * TAU) / 22,
      r = (p.i ? 11.5 : 6.4) * p.scale;
    return [p.x + Math.cos(t) * r, p.z + Math.sin(t) * r];
  });
  for (const q of sites) {
    if (q === p) continue;
    const dx = q.x - p.x,
      dz = q.z - p.z;
    const score = ([x, z]) =>
      (x - (p.x + q.x) / 2) * dx + (z - (p.z + q.z) / 2) * dz;
    const input = poly;
    poly = [];
    input.forEach((a, j) => {
      const b = input[(j + 1) % input.length],
        A = score(a),
        B = score(b);
      if (A <= 0) poly.push(a);
      if (A <= 0 !== B <= 0) {
        const t = A / (A - B);
        poly.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    });
  }
  const path = [];
  poly.forEach(([x, z], i) => {
    const [u, v] = poly[(i + 1) % poly.length],
      n = Math.ceil(Math.hypot(u - x, v - z) / 0.22);
    for (let j = 0; j < n; j++)
      path.push([x + ((u - x) * j) / n, z + ((v - z) * j) / n]);
  });
  return path.length ? [...path, path[0]] : [];
}
export function territories(group, s, map, region, land) {
  const edges = [],
    tracks = [];
  for (const p of region.sites) {
    const state = route(s, p.i);
    const color =
      state === "Roman" ? 0xf0683c : state === "Open" ? 0xffcd61 : 0xb6daee;
    const rim = [];
    ribbon(
      rim,
      perimeter(p, region.sites),
      0.056,
      (x, z) => land.height(x, z) + 0.075,
    );
    const mat = sheet(group, rim, color, 0.6);
    if (mat) edges.push({ p, mat, state });
  }
  for (const [k, [i, j]] of map.edges.entries()) {
    const dest = s.held.includes(i) ? j : s.held.includes(j) ? i : null;
    if (
      dest === null ||
      route(s, dest) !== "Open" ||
      region.routes[k].length < 2
    )
      continue;
    const line = [];
    ribbon(line, region.routes[k], 0.084, (x, z) => land.height(x, z) + 0.084);
    const mat = sheet(group, line, 0xf8ce68, 0.82);
    if (mat) tracks.push({ dest, mat });
  }
  return (target, hover, range) => {
    const opacity = Math.min(1, Math.max(0, (range - 6) / 14));
    for (const { p, mat, state } of edges)
      mat.opacity =
        opacity *
        (p.i === hover
          ? 0.84
          : p.i === target
            ? 0.49
            : state === "Roman"
              ? 0.28
              : 0);
    for (const { dest, mat } of tracks)
      mat.opacity = opacity * (dest === target ? 0.89 : 0.25);
  };
}
