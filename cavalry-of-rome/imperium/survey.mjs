// The survey is a Nexus sequence output shared by the mesh, scene dressing,
// paint, marching columns and route preview. All distances are world units.
import { point, hexes } from "./war.mjs";

const works = ["granary", "foundry", "temple", "fort", "watch", "market"];
export const landmarkFor = (p) => (p.i % 10 === 0 ? "city" : works[p.kind]);
export function roadPoints(a, b) {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return [
      a.x + (b.x - a.x) * t + 0.092 * Math.sin(t * 2 * Math.PI),
      a.z + (b.z - a.z) * t + 0.09 * Math.sin(t * Math.PI),
    ];
  });
}
export function survey({ request: { map, battle } }) {
  if (!battle)
    return {
      chart: {
        routes: [...map.edges.map(([i, j]) =>
          roadPoints(map.sites[i], map.sites[j]),
        ),...(map.approaches||[])],
        settlements: [],
        channel: [],
        cells: [],
        seed: map.id,
      },
    };
  const site = map.sites[battle.target ?? 1],
    seed = map.id * 11 + site.i;
  const cells = hexes(4).map(({ q, r }) => {
    const f = battle.features.find((p) => p.q === q && p.r === r);
    return { q, r, xy: point({ q, r }), type: f?.type ?? "field" };
  });
  // The track follows the actual crossing, including old saves with three fords.
  const ford = cells.filter((c) => c.type === "bridge");
  const road = cells
    .filter((c) => c.type === "road" || (c.type === "bridge" && c.q === 0))
    .sort((a, b) => b.r - a.r)
    .map((c) => c.xy);
  const s = seed % 2 ? 1 : -1,
    dx = (seed % 5) * 0.19;
  const settlements = [
    {
      x: -s * (8.56 + dx),
      z: -4.74 + dx,
      r: 1.67,
      y: 0.46,
      model: landmarkFor(site),
      scale: site.i === 10 ? 1.02 : 0.96,
      yaw: 0.31 * s,
    },
    {
      x: s * 8.8,
      z: 3.84 + dx,
      r: 1.22,
      y: 0.31,
      model: "watch",
      scale: 0.73,
      yaw: -0.28 * s,
    },
    {
      x: s * 8.04,
      z: -5.48,
      r: 1.14,
      y: 0.54,
      model: "villa",
      scale: 0.74,
      yaw: 0.45 * s,
    },
    {
      x: -s * 9.12,
      z: 3.22,
      r: 1.12,
      y: 0.26,
      model: "field",
      scale: 0.96,
      yaw: 0.27 * s,
    },
  ];
  const routes = [];
  if (road.length) {
    routes.push([
      [-s * 11, -8],
      [-s * 6, -8.3],
      [-s * 2.9, -8],
      [-s * 0.88, -7.35],
      ...road,
      [0.17 * s, 7.46],
      [3.49 * s, 8.37],
      [8.6 * s, 7.72],
      [11 * s, 6.87],
    ]);
    for (const [j, { x, z }] of settlements.entries()) {
      const sign = Math.sign(x);
      routes.push([
        [x, z],
        [x + 0.73 * sign, z + Math.sign(z) * 1.49],
        [sign * 10.6, Math.sign(z) * 7.83],
        [sign * 13.02, Math.sign(z) * 9],
      ]);
    }
  }
  const land=battle.land;
  if(land?.road?.length && routes.length) {
    routes[0]=[...routes[0].slice(0,4),...land.road,...routes[0].slice(-4)];
  }
  const channel = [];
  if (ford.length || cells.some((c) => c.type === "river")) {
    for (let i = -128; i <= 128; i++) {
      const x = i / 8,
        far = Math.max(0, Math.abs(x) - 7.94);
      // The central nine cells set the course. Narrow the banks at each span.
      const atSpan = ford.some((p) => Math.abs(p.xy[0] - x) < 0.72);
      const z =
        (atSpan ? 0 : 0.063 * Math.sin(x * 2.9 + seed)) +
        0.51 * Math.sin(0.92 * far) * Math.sign(x);
      const w = atSpan
        ? 0.71
        : 0.735 + 0.074 * Math.sin(x * 3.7 + seed) + 0.037 * Math.sin(9 * x);
      channel.push([x, z, w]);
    }
  }
  return {
    chart: { ...(land?{land}:{}), seed, site: site.name, settlements, cells, channel, routes },
  };
}
