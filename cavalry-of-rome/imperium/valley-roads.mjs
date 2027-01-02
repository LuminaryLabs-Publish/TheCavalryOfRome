import * as T from "../vendor/graphics.mjs";
import { toField, toWorld } from "./valley-space.mjs";

// One surface for paths, bridges, riders, convoys and the marching column.
// Subdivide every bend before adding its shoulders so roads follow the relief.
function samples(line, step) {
  const out = [line[0]];
  for (let j = 1; j < line.length; j++) {
    const [a, b] = line[j - 1],
      [x, z] = line[j];
    const n = Math.ceil(Math.hypot(x - a, z - b) / step);
    for (let i = 1; i <= n; i++)
      out.push([a + ((x - a) * i) / n, b + ((z - b) * i) / n]);
  }
  return out;
}
export function ribbon(positions, points, width, y) {
  let last;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i],
      [a, b] = points[Math.max(0, i - 1)],
      [c, d] = points[Math.min(i + 1, points.length - 1)];
    const f =
      (typeof width === "function" ? width(i) : width) /
      (Math.hypot(d - b, c - a) || 1);
    const pair = [-1, 1].map((sign) => {
      const u = x + sign * (d - b) * f,
        v = z - sign * (c - a) * f;
      return [u, y(u, v, i), v];
    });
    if (last)
      positions.push(
        ...last[0],
        ...last[1],
        ...pair[0],
        ...last[1],
        ...pair[1],
        ...pair[0],
      );
    last = pair;
  }
}
export function sheet(group, positions, color, opacity = 1) {
  if (!positions.length) return;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  const mat = new T.MeshBasicMaterial({
    color,
    side: T.DoubleSide,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  group.add(new T.Mesh(geo, mat));
  return mat;
}
export function grid(group, site, height) {
  const points = [];
  // Keep the active crossings legible even when transparent district paths
  // sort behind the slopes. Sample both banks and the center of the channel.
  if(site.land.wet) {
    const water=[],light=[];
    const strip=(offset,width,out,raise)=>{
      const path=Array.from({length:121},(_,i)=>toWorld(site,
        -8.18+i*(16.36/120),offset+.045*Math.sin(.29*i)));
      ribbon(out,path,i=>width*site.scale*Math.min(1,i/8,(120-i)/8),
        (x,z)=>height(x,z)+raise*site.scale);
    };
    for(let j=-2;j<=2;j++)strip(j*.23,.12,water,.021);
    strip(-.552,.019,light,.027);
    strip(.552,.019,light,.027);
    sheet(group,water,"#388c99",.96);
    sheet(group,light,"#bce2d5",.8);
  }
  for (const c of site.land.cells) {
    const corners = Array.from({ length: 7 }, (_, k) => {
      const a = ((k + 0.5) * Math.PI) / 3;
      return toWorld(site, c.x + Math.cos(a) * 0.99, c.z + Math.sin(a) * 0.99);
    });
    ribbon(
      points,
      samples(corners, 0.18 * site.scale),
      0.011 * site.scale,
      (x, z) => height(x, z) + 0.045 * site.scale,
    );
  }
  sheet(group, points, "#f6e3aa", 0.62);
}
function exit(site, toward) {
  const [path] = site.paths;
  if (!path) return [[site.x, site.z]];
  const dist = ([x, z], s) => Math.hypot(x - s.x, z - s.z);
  const center = path.reduce((a, b) => (dist(a, site) < dist(b, site) ? a : b));
  const k = path.indexOf(center);
  const line =
    dist(path[0], toward) < dist(path.at(-1), toward)
      ? path.slice(0, k + 1).reverse()
      : path.slice(k);
  return [
    [site.x, site.z],
    ...line.filter(
      (v) =>
        dist(v, site) > 0.2 * site.scale && dist(v, site) < 9.5 * site.scale,
    ),
  ];
}
export function roadsFor(world, map, terrain) {
  const { height, water } = terrain,
    group = new T.Group(),
    tracks = [],
    streams = [],
    decks = [];
  const wet = world.sites.filter((s) => s.land?.wet);
  function channel(x, z) {
    for (const s of wet) {
      if (Math.abs(x - s.x) > 9 * s.scale || Math.abs(z - s.z) > 9 * s.scale)
        continue;
      const [u, v] = toField(s, x, z);
      if (Math.abs(v) < 0.63 && Math.abs(u) <= 8.3) {
        const span = s.land.cells.some(
          (c) => c.type === "bridge" && Math.abs(u - c.x) < 0.66,
        );
        return { span, y: s.base - 0.214 * s.scale };
      }
    }
    return null;
  }
  for (const s of wet) {
    const line = Array.from({ length: 113 }, (_, i) =>
      toWorld(s, 16.6 * (i / 112 - 0.5), 0.066 * Math.sin(0.31 * i)),
    );
    ribbon(
      streams,
      line,
      (i) =>
        Math.min(1, i / 9, (112 - i) / 9) *
        (0.62 + 0.035 * Math.cos(i * 0.53)) *
        s.scale,
      (x, z) =>
        Math.max(s.base - 0.214 * s.scale, height(x, z) + 0.012 * s.scale),
    );
  }
  const spans = [];
  function road(path, width) {
    const line = samples(path, 0.19);
    const ys = line.map(([x, z]) => {
      const w = water(x, z);
      return w === null ? -Infinity : Math.max(height(x, z) + 0.045, w + 0.09);
    });
    // Grade approaches only where an actual water crossing needs a ramp.
    for (let j = 1; j < ys.length; j++)
      ys[j] = Math.max(ys[j], ys[j - 1] - 0.125);
    for (let j = ys.length - 2; j >= 0; j--)
      ys[j] = Math.max(ys[j], ys[j + 1] - 0.125);
    line.forEach(
      ([x, z], i) => (ys[i] = Math.max(ys[i], height(x, z) + 0.012)),
    );
    ribbon(
      tracks,
      line,
      (i) => width * (1 + 0.06 * Math.sin(i * 0.81)),
      (x, z) => height(x, z) + 0.016,
    );
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1],
        [x, z] = line[i],
        u = x - a,
        v = z - b;
      const segment = { a, b, u, v, width, inv: 1 / (u * u + v * v || 1) };
      if (!world.home) world.roads.push(segment);
      if (ys[i] - height(x, z) < 0.04 && ys[i - 1] - height(a, b) < 0.04)
        continue;
      spans.push({ ...segment, y: ys[i - 1], rise: ys[i] - ys[i - 1] });
      ribbon(
        decks,
        [line[i - 1], line[i]],
        width + 0.035,
        (_, __, j) => ys[i - 1 + j] + 0.009,
      );
    }
    return line;
  }
  for (const s of world.sites)
    for (const p of s.paths.slice(0, 1)) road(p, 0.125 * s.scale);
  world.routes = map.edges.map(([i, j]) => {
    const a = world.sites[i],
      b = world.sites[j];
    const start = exit(a, b),
      end = exit(b, a).reverse();
    const [x, z] = start.at(-1),
      [u, v] = end[0];
    const mid = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12,
        turn = Math.sin(2 * Math.PI * t) * 0.046;
      return [
        x + (u - x) * t + (v - z) * turn,
        z + (v - z) * t - (u - x) * turn,
      ];
    });
    road(mid, 0.083);
    return samples([...start, ...mid.slice(1, -1), ...end], 0.19);
  });
  for (const line of map.approaches ?? [])
    road(
      line.map(([x, z]) => [x * 9, z * 9]),
      0.2,
    );
  const trails = sheet(group, tracks, "#be9061", 0.65);
  const channels = sheet(group, streams, "#42999b", 0.9);
  const crossings = sheet(group, decks, "#755539", 0.85);
  function deck(x, z) {
    let high = terrain.deck?.(x, z) ?? null;
    for (const s of spans) {
      const dx = x - s.a,
        dz = z - s.b;
      if (Math.abs(dx) > 0.48 || Math.abs(dz) > 0.48) continue;
      const t = Math.max(0, Math.min(1, (dx * s.u + dz * s.v) * s.inv));
      if (Math.hypot(dx - s.u * t, dz - s.v * t) < s.width + 0.048)
        high = Math.max(high ?? -Infinity, s.y + t * s.rise + 0.01);
    }
    return high;
  }
  return {
    group,
    spanCount: spans.length,
    zoom(range) {
      const near = Math.min(1, Math.max(0, (41 - range) / 23));
      if (trails) trails.opacity = 0.28 + 0.45 * near;
      if (channels) channels.opacity = 0.11 + 0.78 * near;
      if (crossings) crossings.opacity = 0.58 + 0.32 * near;
    },
    floor(x, z) {
      const c = channel(x, z),
        h = height(x, z);
      if (c?.span) return Math.max(h, c.y + 0.012);
      const d = deck(x, z);
      return d === null ? h : Math.max(h, d);
    },
    blocked(x, z) {
      if (Math.max(Math.abs(x), Math.abs(z)) > terrain.limit) return true;
      const c = channel(x, z);
      return c ? !c.span : water(x, z) !== null && deck(x, z) === null;
    },
  };
}
