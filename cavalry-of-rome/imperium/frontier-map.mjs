// Local map frame spans x [-17,17], z [-14.5,14.5]. Integer sector
// coordinates stay separate from render coordinates, including when negative.
export const neighbors = Object.freeze({
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
});
export const provinceKey = (x, z) => x + "/" + z;
export function digest(...values) {
  let n = 2166136261;
  for (const c of values.join(":"))
    n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}
const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
// Use the same lattice point for a cell's right edge and its neighbor's left.
// Work in sector-local fractions to avoid losing precision during long marches.
export function surface(seed, x, z, u, v) {
  x += Math.floor(u);
  z += Math.floor(v);
  u -= Math.floor(u);
  v -= Math.floor(v);
  let h = 0;
  for (const { n, values } of lattice(seed, x, z)) {
    const px = u * n,
      pz = v * n,
      a = Math.floor(px),
      b = Math.floor(pz);
    const k = a + b * (n + 1);
    h +=
      (mix(
        mix(values[k], values[k + 1], px - a),
        mix(values[k + n + 1], values[k + n + 2], px - a),
        pz - b,
      ) *
        1.65) /
      n;
  }
  return h;
}

// Keep only the nine nearest recently sampled height lattices. Eviction
// never changes the geometry because every point has a global address.
const lattices = new Map();
function lattice(seed, x, z) {
  const key = seed + "/" + x + "/" + z;
  if (!lattices.has(key)) {
    const grids = [2, 5, 11, 23].map((n) => ({
      n,
      values: Float64Array.from(
        { length: (n + 1) ** 2 },
        (_, i) =>
          digest(
            seed,
            "height",
            n,
            x * n + (i % (n + 1)),
            z * n + Math.floor(i / (n + 1)),
          ) /
            2147483648 -
          1,
      ),
    }));
    if (lattices.size === 9) lattices.delete(lattices.keys().next().value);
    lattices.set(key, grids);
  }
  return lattices.get(key);
}

const roots = [
  "Bel",
  "Ald",
  "Vel",
  "Mar",
  "Tor",
  "Ari",
  "Sel",
  "Gal",
  "Nur",
  "Mal",
  "Din",
  "Cir",
  "Val",
  "Cor",
  "Cas",
  "Ost",
  "Bran",
  "Iber",
  "Torv",
  "Alb",
  "Nar",
  "Dur",
  "Syr",
  "Ocr",
  "Rav",
  "Part",
  "Agr",
  "Flav",
  "Mon",
  "Fab",
  "Dan",
  "Cap",
];
const ends = [
  "ium",
  "ona",
  "ica",
  "antia",
  "ora",
  "ula",
  "is",
  "via",
  "eria",
  "ia",
  "ina",
  "ara",
  "ata",
  "ida",
  "inum",
  "ella",
];
const nameAt = (n) =>
  roots[n % roots.length] + ends[Math.floor(n / roots.length) % ends.length];
const regionAt = (seed, x, z) => nameAt(digest(seed, "province", x, z));
export const powers = [
  "The Reed League",
  "The Red Horse",
  "The Salt Princes",
  "The Bronze Guard",
  "The Alder Court",
  "The Three Valleys",
];
const leaders = ["Varda", "Tarsa", "Philo", "Acer", "Epona", "Rhex"];
export const crises = [
  [
    "The broken span",
    "A river town needs grain from a former enemy. The bridge has fallen and ferrymen control the price.",
    "Rebuild the bridge",
    "Restore grain traffic",
  ],
  [
    "Hostages at dusk",
    "Border raiders hold a magistrate’s family. A prisoner exchange could bring them home.",
    "Arrange an exchange",
    "Guarantee safe conduct",
  ],
  [
    "The long drought",
    "Soldiers and herders are draining the same wells. Their guards will fight over the next bucket.",
    "Dig a cistern",
    "Share water rights",
  ],
  [
    "The winter levy",
    "A tax collector took the seed grain. Village elders have closed their storehouses.",
    "Return the grain",
    "Set a winter tithe",
  ],
  [
    "The stolen eagle",
    "A rival captain carries a Roman standard. Witnesses want protection before they testify.",
    "Guard the witnesses",
    "Recognize the new captain",
  ],
  [
    "Salt and iron",
    "Miners walked out after the last wagon was seized. A guild offers to reopen the track.",
    "Repair the mine road",
    "Divide the tolls",
  ],
  [
    "A vacant throne",
    "Two heirs claim the valley. Farmers have been forced to pay both of them.",
    "Summon the elders",
    "Bind the succession",
  ],
  [
    "The missing patrol",
    "A courier blames the neighboring garrison. Scouts found tracks leading into the hills.",
    "Send trackers",
    "Set a joint watch",
  ],
];
const wet = (seed, x) => x === 0 || digest(seed, "basin", x) % 4 === 0;
function border(seed, x, z, axis) {
  const n = digest(seed, "road", x, z, axis);
  return {
    id: seed + "/" + x + "/" + z + "/" + axis,
    offset: 0.3 + (n % 401) / 1000,
    cost: 1 + ((n >>> 12) % 3),
    river: axis === "h" && wet(seed, x),
    elevation: surface(
      seed,
      x,
      z,
      axis === "h" ? 0.3 + (n % 401) / 1000 : 0,
      axis === "v" ? 0.3 + (n % 401) / 1000 : 0,
    ),
  };
}
function overview(seed, x, z) {
  const chapter = x === 0 && z === 0 ? 5 : digest(seed, "terrain", x, z) % 12;
  return {
    key: provinceKey(x, z),
    x,
    z,
    chapter,
    region: regionAt(seed, x, z),
    river: wet(seed, x),
  };
}
export function sectorAt(seed, x, z) {
  return {
    ...overview(seed, x, z),
    seed,
    borders: {
      north: border(seed, x, z, "h"),
      south: border(seed, x, z + 1, "h"),
      east: border(seed, x + 1, z, "v"),
      west: border(seed, x, z, "v"),
    },
  };
}
// Generate lightweight previews outside the 3×3 near ring. Untouched
// territory is never added to the save or the economic simulation.
export function frontWindow(seed, x, z) {
  const cells = [];
  for (let j = -3; j <= 3; j++)
    for (let i = -3; i <= 3; i++) {
      const near = Math.max(Math.abs(i), Math.abs(j)) <= 1;
      cells.push({ ...(near ? sectorAt : overview)(seed, x + i, z + j), near });
    }
  return cells;
}

export function mapProvince(base, frontier) {
  const { war } = frontier;
  const { seed, x, z, borders, region } = war.sector;
  const key = digest(seed, "places", x, z);
  // A coprime stride visits each of the 512 names only once per sector.
  const names = base.names.map((_, i) =>
    nameAt(key + i * (1 + 2 * ((key >>> 8) % 128))),
  );
  const edges = base.edges.slice(0, 14);
  const extra = [
    [6, 7],
    [3, 4],
    [4, 5],
    [8, 9],
    [1, 2],
  ];
  for (const [i, e] of extra.entries()) if ((key >> i) & 1) edges.push(e);
  const sites = base.sites.map((v) => {
    const n = digest(key, "town", v.i);
    const foes =
      v.i === 0
        ? 0
        : Math.max(
            2,
            Math.min(
              6,
              v.foes +
                Number(v.i === war.target) +
                war.pressure -
                Number(war.reclaimed),
            ),
          );
    return {
      ...v,
      foes,
      name: names[v.i],
      x: v.x + ((n % 23) - 11) * 0.014,
      z: v.z + (((n >>> 9) % 23) - 11) * 0.015,
      links: edges
        .filter((e) => e.includes(v.i))
        .map(([a, b]) => (v.i === a ? b : a)),
    };
  });
  const approaches = Object.entries(neighbors).map(([side, [dx, dz]]) => {
    const { offset } = borders[side];
    const to = [
      dx ? dx * 17 : 34 * (offset - 0.5),
      dz ? dz * 14.5 : 29 * (offset - 0.5),
    ];
    const from =
      sites[
        dx === -1
          ? 0
          : dx === 1
            ? 10
            : dz === -1
              ? base.id % 2
                ? 5
                : 3
              : base.id % 2
                ? 3
                : 5
      ];
    return Array.from({ length: 21 }, (_, i) => {
      const t = i / 20,
        bend = Math.sin(t * Math.PI) * 0.35;
      return [
        from.x + (to[0] - from.x) * t + dz * bend,
        from.z + (to[1] - from.z) * t + dx * bend,
      ];
    });
  });
  const [title, brief] = crises[war.kind];
  return {
    ...base,
    names,
    edges,
    sites,
    approaches,
    frontier: { seed, x, z, borders },
    region,
    title,
    brief,
    quota: war.quota,
    leader: leaders[war.rival],
    ending: "The next road leads beyond " + region + ".",
  };
}
