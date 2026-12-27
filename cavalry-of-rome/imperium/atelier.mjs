import { library, climateRig } from "./surfaces.mjs";
import { operation } from "./campaign.mjs";
import { math, sampleParticles } from "../vendor/runtime.mjs";
import { hexes, point } from "./war.mjs";
// All parts are in model space. A recipe yields ordinary serializable data.
// The host batches shared shapes and materials after Sequence has validated them.
const ivory = "#f2d9a0",
  limestone = "#c39f74",
  tile = "#be4929",
  umber = "#552e22",
  bronze = "#bd7832",
  gold = "#ffcc56",
  iron = "#586269",
  ink = "#241f23",
  wine = "#a01c26";
function sculpt() {
  const parts = [];
  const add = (shape, c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) =>
    parts.push({ shape, c, x, y, z, w, h, d, rz, rx, ry });
  const brush =
    (shape) =>
    (...args) =>
      add(shape, ...args);
  return {
    parts,
    add,
    box: brush("box"),
    round: brush("ball"),
    pole: brush("pole"),
    spire: brush("spire"),
    rock: brush("stone"),
  };
}
function standard(m, x, y, z, c) {
  m.pole(umber, x, y + 0.78, z, 0.045, 1.56, 0.045);
  m.pole(gold, x, y + 1.43, z, 0.046, 0.68, 0.046, Math.PI / 2);
  m.box(c, x, y + 1.15, z, 0.54, 0.58, 0.036);
  for (let a of [-1, 1]) {
    m.box(gold, x + a * 0.232, y + 1.15, z + 0.023, 0.025, 0.56, 0.018);
    m.box(gold, x + a * 0.12, y + 1.67, z, 0.29, 0.085, 0.08, a * 0.36);
  }
  m.round(gold, x, y + 1.62, z, 0.14, 0.23, 0.12);
  m.box(gold, x, y + 1.15, z + 0.03, 0.165, 0.165, 0.025, 0.785);
  m.box(gold, x, y + 0.9, z + 0.03, 0.5, 0.03, 0.025);
}
function masonry({ biome }) {
  const sandy = biome === "desert",
    roof = sandy ? "#bc7734" : tile,
    wall = sandy ? "#ffdf9f" : ivory;
  function house(m, x, z, w, h, y = 0) {
    m.box(wall, x, y + h / 2, z, w, h, w * 0.85);
    m.box(umber, x, y + h * 0.32, z + w * 0.43, w * 0.21, h * 0.64, 0.02);
    for (const a of [-1, 1]) {
      m.box(
        roof,
        x,
        y + h + w * 0.085,
        z + a * w * 0.24,
        w * 1.12,
        w * 0.1,
        w * 0.57,
        0,
        a * 0.36,
      );
      m.box(
        ink,
        x + a * w * 0.31,
        y + h * 0.58,
        z + w * 0.43,
        w * 0.11,
        h * 0.21,
        0.03,
      );
    }
  }
  function tower(m, x, z, h) {
    m.pole(limestone, x, h * 0.5, z, 0.46, h, 0.46);
    m.pole(wall, x, h - 0.025, z, 0.55, 0.11, 0.55);
    for (let i = 0; i < 8; i++) {
      let a = (i * Math.PI) / 4;
      m.box(
        wall,
        x + 0.222 * Math.sin(a),
        h + 0.075,
        z + 0.222 * Math.cos(a),
        0.11,
        0.155,
        0.096,
        0,
        0,
        a,
      );
    }
    m.box(ink, x, h * 0.68, z + 0.23, 0.045, 0.14, 0.02);
  }
  const city = sculpt(),
    fort = sculpt(),
    villa = sculpt(),
    temple = sculpt(),
    port = sculpt();
  house(villa, 0, 0, 0.78, 0.5);
  house(villa, 0.37, 0.18, 0.43, 0.35);
  for (const m of [city, fort]) {
    m.pole("#78644b", 0, 0.085, 0, 2.18, 0.18, 2.18);
    for (let i = 0; i < 8; i++) {
      let a = (i * Math.PI) / 4,
        x = Math.sin(a),
        z = Math.cos(a);
      m.box(limestone, x * 0.86, 0.33, z * 0.86, 0.74, 0.5, 0.13, 0, 0, a);
      m.box(wall, x * 0.86, 0.615, z * 0.86, 0.755, 0.074, 0.17, 0, 0, a);
      if (i % 2 || m === city)
        tower(
          m,
          Math.sin(a + 0.3927) * 0.935,
          Math.cos(a + 0.3927) * 0.935,
          0.85 + (i % 2) * 0.17,
        );
    }
    m.box(umber, 0, 0.33, 0.95, 0.38, 0.51, 0.1);
    m.round(umber, 0, 0.54, 0.95, 0.39, 0.29, 0.11);
    for (let i = -1; i < 2; i++)
      house(m, i * 0.45, 0.21, 0.405, 0.51 + Math.abs(i) * 0.27, 0.17);
    house(m, 0, -0.3, 0.8, 0.98, 0.17);
    if (m === city) {
      tower(m, -0.38, -0.32, 1.61);
      tower(m, 0.38, -0.32, 1.61);
      m.spire(roof, 0, 1.52, -0.3, 1.04, 0.6, 1.04);
    }
  }
  for (let j = 0; j < 3; j++)
    temple.box(
      j === 1 ? limestone : ivory,
      0,
      0.067 + j * 0.13,
      0,
      1.85 - j * 0.18,
      0.135,
      1.55 - j * 0.18,
    );
  for (let i = -2; i <= 2; i++)
    for (let d of [-1, 1]) {
      temple.pole(ivory, i * 0.31, 0.82, d * 0.45, 0.14, 0.98, 0.14);
      temple.pole(limestone, i * 0.31, 1.23, d * 0.45, 0.21, 0.12, 0.21);
    }
  temple.box(umber, 0, 0.84, 0, 1.1, 0.88, 0.53);
  temple.box(ivory, 0, 1.32, 0, 1.66, 0.15, 1.37);
  for (let a of [-1, 1])
    temple.box(roof, a * 0.4, 1.535, 0, 0.93, 0.1, 1.44, -a * 0.33);
  temple.round(gold, 0, 1.485, 0.685, 0.2, 0.2, 0.07);
  port.round(umber, 0, 0.09, 0, 1.75, 0.45, 0.67);
  port.pole(umber, 0, 0.85, 0, 0.064, 1.65, 0.064);
  for (let i = -3; i <= 3; i++)
    port.box(i % 3 ? ivory : wine, i * 0.14, 0.98, 0.06, 0.145, 0.92, 0.058);
  for (let a of [-1, 1])
    for (let i = -3; i <= 3; i++)
      port.pole(
        umber,
        i * 0.19,
        0.085,
        a * 0.44,
        0.025,
        0.58,
        0.025,
        0,
        a * 1.25,
      );
  const towerKeep = sculpt(),
    market = sculpt(),
    granary = sculpt(),
    foundry = sculpt();
  for (let m of [towerKeep, market, granary, foundry])
    m.pole("#887254", 0, 0.065, 0, 1.94, 0.13, 1.94);
  tower(towerKeep, -0.23, -0.12, 1.7);
  towerKeep.spire(roof, -0.23, 2, -0.12, 0.76, 0.55, 0.76);
  house(towerKeep, 0.27, 0.18, 0.78, 0.58, 0.13);
  for (let side of [-1, 1]) {
    tower(granary, 0.48 * side, -0.25, 1.18);
    granary.spire("#d99940", 0.48 * side, 1.46, -0.25, 0.76, 0.59, 0.76);
    house(market, 0.46 * side, -0.24, 0.69, 0.76, 0.13);
    for (let i = 0; i < 5; i++)
      market.box(
        i % 2 ? ivory : wine,
        0.46 * side + (i - 2) * 0.16,
        0.64,
        0.33,
        0.16,
        0.065,
        0.62,
        0,
        0.21,
      );
    for (let a of [-1, 1])
      market.pole(umber, 0.46 * side + a * 0.32, 0.35, 0.57, 0.04, 0.45, 0.04);
    foundry.pole("#6c4735", side * 0.37, 1.05, -0.33, 0.27, 1.57, 0.27);
    foundry.pole("#a77442", side * 0.37, 1.8, -0.33, 0.32, 0.12, 0.32);
  }
  house(granary, 0, 0.29, 1.12, 0.54, 0.13);
  house(foundry, 0, 0.19, 1.19, 0.78, 0.13);
  foundry.box("#ff8d20", 0, 0.41, 0.708, 0.19, 0.36, 0.04);
  let out = {
    granary: granary.parts,
    foundry: foundry.parts,
    market: market.parts,
    watch: towerKeep.parts,
    city: city.parts,
    fort: fort.parts,
    temple: temple.parts,
    villa: villa.parts,
    ship: port.parts,
  };
  for (let [n, c] of [
    ["rome", wine],
    ["enemy", "#165481"],
  ]) {
    let m = sculpt();
    standard(m, 0, 0, 0, c);
    out[n] = m.parts;
  }
  return out;
}
function foundry() {
  const models = {};
  for (let side of ["attacker", "defender"])
    for (let rank of ["heavy", "medium", "light"]) {
      const m = sculpt(),
        r = side === "attacker",
        cloth = r ? "#dd2933" : "#007cad",
        skin = r ? "#c98b5e" : "#c18752",
        metal = r ? "#c79a58" : "#687a88",
        horse = r ? "#693c28" : "#404049",
        mounted = rank === "heavy",
        y = mounted ? 0.84 : 0;
      if (mounted) {
        m.round(horse, 0, 0.77, 0, 0.51, 0.49, 1.22);
        m.round(horse, 0, 0.78, -0.39, 0.54, 0.56, 0.61);
        m.round(horse, 0, 1.065, 0.423, 0.421, 0.87, 0.454, 0, 0.44);
        m.round(horse, 0, 1.414, 0.656, 0.343, 0.41, 0.63, 0, 0.36);
        m.round(ink, 0, 1.311, 0.883, 0.304, 0.26, 0.239);
        m.round(ink, 0, 1.229, 0.316, 0.21, 0.767, 0.193, 0, 0.491);
        m.round(ink, 0, 0.614, -0.693, 0.154, 0.81, 0.15, 0, 0.38);
        for (let a of [-1, 1]) {
          m.spire(horse, 0.103 * a, 1.67, 0.558, 0.089, 0.24, 0.121);
          m.round(ink, 0.16 * a, 1.487, 0.707, 0.05, 0.053, 0.05);
          m.pole(umber, a * 0.191, 1.267, 0.34, 0.038, 0.839, 0.038, 0, 1.24);
          for (let b of [-1, 1]) {
            m.round(
              horse,
              a * 0.163,
              0.537,
              0.362 * b,
              0.186,
              0.517,
              0.234,
              0,
              b * 0.16,
            );
            m.pole(
              horse,
              a * 0.163,
              0.256,
              0.378 * b,
              0.096,
              0.385,
              0.098,
              0,
              -b * 0.19,
            );
            m.box(ink, a * 0.161, 0.063, 0.412 * b, 0.14, 0.126, 0.189);
          }
          m.round(cloth, 0.24 * a, 0.834, -0.08, 0.082, 0.374, 0.56);
          m.box(gold, a * 0.282, 0.735, -0.08, 0.02, 0.036, 0.411);
        }
      }
      for (let a of [-1, 1]) {
        const x = mounted ? 0.271 : 0.109;
        m.pole(umber, a * x, y + 0.277, 0, 0.133, 0.475, 0.144, a * 0.08);
        m.box(ink, a * x, y + 0.071, 0.053, 0.162, 0.126, 0.231);
        m.round(metal, a * 0.212, y + 0.822, 0, 0.205, 0.195, 0.244);
        m.pole(
          skin,
          a * 0.255,
          y + 0.658,
          0.105,
          0.114,
          0.331,
          0.124,
          -a * 0.19,
          -0.53,
        );
      }
      m.round(cloth, 0, y + 0.602, -0.144, 0.552, 0.834, 0.226, 0, 0.24);
      m.pole(iron, 0, y + 0.696, 0, 0.412, 0.432, 0.348);
      for (let i = 0; i < 4; i++)
        m.pole(
          i === 0 ? umber : metal,
          0,
          y + 0.532 + i * 0.078,
          0,
          0.44 - i * 0.012,
          0.062,
          0.37,
        );
      m.round(skin, 0, y + 1.002, 0, 0.309, 0.36, 0.308);
      m.round(metal, 0, y + 1.126, -0.01, 0.38, 0.302, 0.393);
      m.pole(gold, 0, y + 1.093, 0.012, 0.413, 0.04, 0.426);
      m.round(cloth, 0, y + 1.28, -0.072, 0.098, 0.246, 0.439, 0, 0.15);
      for (const a of [-1, 1])
        m.box(iron, 0.139 * a, y + 1, 0.068, 0.054, 0.184, 0.118);
      if (rank !== "light") {
        m.round("#e8b865", -0.317, y + 0.644, 0.255, 0.55, 0.8, 0.14);
        m.round(cloth, -0.317, y + 0.644, 0.285, 0.503, 0.748, 0.13);
        m.round(gold, -0.317, y + 0.644, 0.36, 0.158, 0.158, 0.099);
        m.box(gold, -0.317, y + 0.644, 0.349, 0.032, 0.63, 0.018);
      }
      m.pole(
        umber,
        0.298,
        y + 0.913,
        0.31,
        0.04,
        rank === "light" ? 1.41 : 1.97,
        0.04,
        -0.092,
        0.16,
      );
      m.spire(
        "#f7ebca",
        0.38,
        y + (rank === "light" ? 1.67 : 1.953),
        0.46,
        0.105,
        0.263,
        0.095,
        -0.092,
        0.16,
      );
      models[side + rank] = m.parts;
    }
  return models;
}
function landscape({ biome }) {
  const pine = sculpt(),
    oak = sculpt(),
    rock = sculpt(),
    cypress = sculpt(),
    field = sculpt(),
    bridge = sculpt();
  const snow = biome === "alpine",
    sand = biome === "desert";
  for (const m of [oak, pine, cypress])
    m.pole("#61462c", 0, 0.339, 0, 0.11, 0.68, 0.11);
  for (let i = 0; i < 3; i++)
    pine.spire(
      snow && i === 2 ? "#eff0d6" : ["#203c32", "#29513a", "#497049"][i],
      0,
      0.67 + i * 0.284,
      0,
      0.96 - i * 0.19,
      0.858,
      0.96 - i * 0.19,
    );
  cypress.rock(sand ? "#8b8648" : "#234536", 0, 0.916, 0, 0.41, 1.42, 0.41);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    oak.rock(
      (sand
        ? ["#97723e", "#b39449", "#c0ad57"]
        : ["#4b642d", "#587734", "#809047"])[i % 3],
      0.259 * Math.cos(a),
      0.715 + i * 0.093,
      0.266 * Math.sin(a),
      0.7,
      0.687,
      0.696,
      a,
    );
    rock.rock(
      sand ? "#b9794d" : ["#726c59", "#98937b", "#b8b195"][i % 3],
      Math.cos(a) * 0.29,
      0.174,
      Math.sin(a) * 0.27,
      0.55,
      0.43 + i * 0.117,
      0.613,
      a,
    );
  }
  for (let i = 0; i < 6; i++)
    field.box(
      i % 2 ? "#b2964a" : "#dbb35b",
      -0.4 + i * 0.16,
      0.022,
      0,
      0.155,
      0.04,
      1,
    );
  for (let i = -4; i <= 4; i++)
    bridge.box("#996a40", 0, 0.051, i * 0.19, 1.05, 0.102, 0.178);
  for (let a of [-1, 1]) {
    bridge.box(umber, a * 0.488, 0.186, 0, 0.071, 0.06, 1.751);
    for (let i = -1; i <= 1; i++)
      bridge.pole(umber, a * 0.48, 0.123, i * 0.73, 0.085, 0.316, 0.085);
  }
  return {
    pine: pine.parts,
    oak: oak.parts,
    cypress: cypress.parts,
    rock: rock.parts,
    field: field.parts,
    bridge: bridge.parts,
  };
}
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
    { towns: "object", armies: "object", wilds: "object" },
    { objects: "object" },
    library,
  ),
  operation("rome.light", { request: "object" }, { rig: "object" }, climateRig),
  ...Object.entries({ masonry, foundry, landscape }).map(([name, make]) =>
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
