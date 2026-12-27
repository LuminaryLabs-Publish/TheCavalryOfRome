import {
  family,
  wood,
  timber,
  dark,
  gild,
  brass,
  iron,
  sail,
  red,
  blue,
} from "./model-craft.mjs";
const signs = [-1, 1],
  pi = Math.PI;
function banner(m, v, rome) {
  const color = rome ? "#b61c29" : "#105886",
    light = rome ? gild : sail;
  m.hinge("pole", [0, 0, 0])
    .use("wood")
    .pole(timber, 0, 0.816, 0, 0.055, 1.632, 0.055);
  m.use("metal").pole(light, 0, 1.443, 0, 0.067, 0.769, 0.067, pi / 2);
  m.pole(brass, 0, 1.56, 0, 0.099, 0.164, 0.099);
  for (const s of signs)
    m.use("metal", 1).orb(light, s * 0.373, 1.445, 0, 0.09, 0.09, 0.09);
  if (rome && v === 0) {
    // Splayed eagle wings, breast, head and beak.
    m.use("metal").orb(gild, 0, 1.709, 0, 0.137, 0.236, 0.126);
    m.orb(gild, 0, 1.81, 0.024, 0.134, 0.115, 0.124);
    m.cone(brass, 0.069, 1.812, 0.047, 0.089, 0.145, 0.084, -pi / 2);
    for (const s of signs) {
      m.rod(gild, [s * 0.027, 1.696, 0], [s * 0.286, 1.835, 0], 0.084, "box");
      for (let i = 0; i < 3; i++)
        m.use("metal", 1).box(
          brass,
          s * (0.125 + i * 0.06),
          1.683 + i * 0.039,
          0,
          0.055,
          0.144,
          0.039,
          s * 0.238,
        );
    }
  } else if (v === 1 && !rome) {
    m.use("metal").orb(iron, 0, 1.683, 0, 0.264, 0.161, 0.112);
    for (const s of signs)
      m.cone(light, 0.143 * s, 1.756, 0, 0.127, 0.3, 0.088, -0.446 * s);
  } else if (v === 1) {
    for (const s of signs)
      m.use("metal").orb(
        light,
        0.108 * s,
        1.711,
        0,
        0.076,
        0.27,
        0.083,
        -0.412 * s,
      );
    m.orb(gild, 0, 1.722, 0, 0.173, 0.189, 0.084);
  } else if (v === 2) {
    m.use("metal").cone(light, 0, 1.785, 0, 0.146, 0.34, 0.148);
    m.box(brass, 0, 1.696, 0, 0.352, 0.055, 0.052);
    if (!rome) m.box(light, 0, 1.721, 0, 0.224, 0.219, 0.055, 0.786);
  } else {
    m.use("metal").orb(gild, 0, 1.772, 0, 0.311, 0.324, 0.07);
    m.orb(dark, 0, 1.772, 0.023, 0.205, 0.201, 0.064);
  }
  m.hinge("flag", [0, 1.443, 0.049]).use("cloth");
  // Each stripe hangs from the crossbar with a shared top and shaped hem.
  const w = v === 2 ? 0.47 : 0.626;
  for (let i = -3; i <= 3; i++) {
    const edge = Math.abs(i);
    const len = rome
      ? [0.714 - edge * 0.041, 0.591 + edge * 0.041, 0.926 - edge * 0.041][v]
      : [0.558 + edge * 0.079, 0.645 + (edge % 2) * 0.162, 0.792 + i * 0.055][
          v
        ];
    m.box(
      Math.abs(i) === 3 ? light : color,
      (w * i) / 7,
      1.44 - len * 0.5,
      0.048,
      w / 7 + 0.0004,
      len,
      0.027,
    );
    m.use("cloth", 1).box(
      light,
      (w * i) / 7,
      1.456 - len,
      0.066,
      w / 7,
      0.022,
      0.018,
    );
    m.use("cloth");
  }
  if (!rome && v === 0) {
    m.orb(gild, 0, 1.159, 0.077, 0.283, 0.283, 0.039);
    m.orb(dark, 0, 1.159, 0.094, 0.203, 0.203, 0.033);
  } else if (!rome && v === 1) {
    m.orb(light, 0, 1.135, 0.078, 0.245, 0.239, 0.041);
    for (const s of signs)
      m.cone(light, 0.105 * s, 1.217, 0.078, 0.092, 0.237, 0.044, -s * 0.38);
  } else if (!rome) {
    m.box(light, 0, 1.161, 0.078, 0.075, 0.425, 0.034, 0.795);
    m.box(light, 0, 1.161, 0.081, 0.075, 0.425, 0.034, -0.795);
  } else if (v === 0) {
    m.box(light, 0, 1.159, 0.072, 0.204, 0.204, 0.024, pi / 4);
    m.orb(red, 0, 1.159, 0.089, 0.125, 0.125, 0.036);
  } else if (v === 1) {
    for (const s of signs)
      m.orb(light, s * 0.087, 1.161, 0.074, 0.069, 0.232, 0.038, -s * 0.409);
    m.orb(light, 0, 1.157, 0.071, 0.086, 0.088, 0.032);
  } else {
    m.box(light, 0, 1.176, 0.079, 0.049, 0.362, 0.03, -0.585);
    m.box(light, 0, 1.143, 0.079, 0.212, 0.047, 0.029, 0.112);
  }
}
function ship(m, v) {
  const len = [1.917, 1.562, 1.39][v],
    beam = v === 1 ? 0.789 : 0.597;
  m.hinge("hull", [0, 0, 0])
    .use("wood")
    .orb(timber, 0, 0.034, 0, len, 0.412, beam);
  m.orb(wood, 0, 0.163, 0, len * 0.97, 0.206, beam * 0.946);
  m.use("paint", 1).orb(
    v === 2 ? red : gild,
    0,
    0.147,
    0,
    len * 1.008,
    0.101,
    beam * 1.017,
  );
  for (const s of signs) {
    m.use("wood").rod(
      wood,
      [s * len * 0.391, 0.122, 0],
      [s * len * 0.496, 0.379, 0],
      0.091,
      "box",
    );
    m.use("metal", 1).orb(
      brass,
      s * len * 0.496,
      0.379,
      0,
      0.141,
      0.131,
      0.121,
    );
  }
  if (v === 0)
    m.use("metal").cone(
      brass,
      0.989,
      0.073,
      0,
      0.127,
      0.35,
      0.113,
      -pi / 2,
      0,
      0,
    );
  if (v === 1) {
    m.use("wood").box(timber, -0.429, 0.353, 0, 0.362, 0.288, 0.436);
    m.use("cloth").gable(sail, -0.429, 0.569, 0, 0.462, 0.175, 0.511);
  }
  const x = v === 1 ? 0.211 : 0,
    top = v === 0 ? 1.48 : 1.296;
  m.use("wood").pole(timber, x, top * 0.5 + 0.128, 0, 0.06, top - 0.193, 0.06);
  m.pole(wood, x, top - 0.039, 0, 0.047, 1.232, 0.047, pi / 2);
  for (const s of signs)
    m.use("cloth", 1).rod(
      sail,
      [x, top + 0.024, 0],
      [s * len * 0.44, 0.293, 0],
      0.015,
    );
  m.hinge("sail", [x, top - 0.033, 0]).use("cloth");
  for (let i = -3; i <= 3; i++) {
    const leng =
      v === 2 ? 0.155 + (0.81 * (3 - i)) / 6 : top - 0.569 + 0.06 * Math.cos(i);
    m.box(
      (i + v) % 3 === 0 ? (v === 1 ? blue : red) : sail,
      x + i * 0.152,
      top - 0.048 - leng * 0.5,
      0.084 - 0.008 * i * i,
      0.153,
      leng + 0.035,
      0.039,
      0,
      -0.101,
      i * 0.069,
    );
  }
  if (v !== 1)
    for (const s of signs) {
      m.hinge(s < 0 ? "oarL" : "oarR", [0, 0.156, s * 0.246]).use("wood", 1);
      for (let i = -2; i <= 2; i++)
        m.rod(
          wood,
          [i * 0.171, 0.217, s * 0.187],
          [i * 0.171 - 0.092, -0.055, s * 0.704],
          0.038,
        );
    }
}
export function insignia() {
  return family({
    ship,
    rome: (m, v) => banner(m, v, true),
    enemy: (m, v) => banner(m, v, false),
  });
}
export function landscape({ biome }) {
  const ice = biome === "alpine",
    sand = biome === "desert";
  const canopy = sand
    ? ["#636235", "#929041", "#c2ab49"]
    : biome === "pine"
      ? ["#1e4738", "#436746", "#698544"]
      : ["#386233", "#578033", "#8ca746"];
  const trunk = (m, h, w = 0.139) =>
    m.use("wood").taper(wood, 0, h / 2, 0, w, h, w);
  function pine(m, v) {
    trunk(m, v === 1 ? 1.148 : 0.923);
    m.hinge("leaves", [0, v === 1 ? 0.861 : 0.411, 0]).use("foliage");
    if (v === 1) {
      m.stone("#274d34", 0, 1.135, 0, 1.324, 0.612, 1.068);
      for (const s of signs)
        m.stone(
          s < 0 ? "#3c6b3c" : ice ? sail : "#4e7641",
          s * 0.216,
          1.268,
          s * 0.117,
          0.982,
          0.531,
          0.86,
          s * 0.115,
        );
    } else {
      const tiers = v === 0 ? 4 : 3;
      for (let i = 0; i < tiers; i++) {
        const w = (v === 0 ? 1.047 : 0.858) - i * 0.165;
        m.cone(
          ice && i === tiers - 1
            ? "#e6efeb"
            : ["#173d30", "#285437", "#35653f", "#547844"][i],
          v === 2 ? i * 0.143 : 0,
          0.588 + i * 0.314,
          0,
          w,
          0.846,
          w,
          v === 2 ? -0.307 : 0,
        );
      }
    }
  }
  function oak(m, v) {
    trunk(m, v === 2 ? 0.559 : 0.93, 0.182);
    if (v === 1)
      for (const s of signs)
        m.rod(timber, [0, 0.34, 0], [s * 0.423, 0.895, 0], 0.111);
    m.hinge("leaves", [0, 0.512, 0]).use("foliage");
    const h = [1.14, 1.014, 0.712][v],
      w = [0.831, 0.713, 0.954][v];
    m.stone(canopy[0], 0, h - 0.092, 0, 0.975, 0.631, 0.893);
    for (let i = 0; i < 4; i++) {
      const a = pi * 0.5 * i;
      m.stone(
        canopy[1 + (i % 2)],
        Math.cos(a) * (v === 1 ? 0.411 : 0.284),
        h + Math.sin(a * 3 + 0.49) * 0.122,
        Math.sin(a) * 0.229,
        w,
        v === 1 ? 0.814 : 0.562,
        w * 0.871,
        a * 0.18,
      );
    }
    if (v === 0)
      m.stone(ice ? sail : canopy[2], 0.072, 1.452, 0, 0.755, 0.611, 0.697);
  }
  function cypress(m, v) {
    trunk(m, 0.71, 0.114);
    if (v === 1) m.rod(timber, [0, 0.19, 0], [-0.223, 0.541, 0.067], 0.093);
    m.hinge("leaves", [0, 0.335, 0]).use("foliage");
    const low = sand ? "#777637" : "#174734",
      high = sand ? "#b59949" : "#34623b";
    m.stone(
      low,
      v === 2 ? 0.114 : 0,
      0.826,
      0,
      0.493,
      1.296,
      0.493,
      v === 2 ? -0.222 : 0,
    );
    m.cone(
      high,
      v === 2 ? 0.22 : 0,
      1.343,
      0,
      0.39,
      v === 1 ? 0.665 : 0.997,
      0.39,
      v === 2 ? -0.222 : 0,
    );
    if (v === 1)
      m.stone(high, -0.231, 0.827, 0.069, 0.353, 0.946, 0.401, 0.092);
  }
  function rock(m, v) {
    const colors = sand
      ? ["#9b5d38", "#bc8250", "#e2ac67"]
      : ["#67645c", "#908974", "#b1a38c"];
    if (v === 0)
      for (const s of signs)
        m.use("stone").stone(
          colors[s < 0 ? 1 : 2],
          s * 0.225,
          0.304,
          s * 0.121,
          0.719,
          s < 0 ? 0.873 : 1.154,
          0.835,
          -s * 0.227,
        );
    if (v === 1)
      for (let i = 0; i < 3; i++)
        m.use("stone").stone(
          colors[i],
          0.076 * i,
          0.112 + 0.181 * i,
          0,
          1.292 - 0.228 * i,
          0.486,
          0.98 - 0.14 * i,
          0.153,
        );
    if (v === 2)
      for (let i = 0; i < 4; i++)
        m.use("stone").stone(
          colors[i % 3],
          Math.sin(i * 1.571) * 0.376,
          0.208,
          Math.cos(i * 1.571) * 0.283,
          0.698,
          0.612 + i * 0.065,
          0.623,
          i * 0.379,
        );
    for (const s of signs)
      m.use("stone", 1).stone(
        colors[0],
        s * 0.427,
        0.079,
        -s * 0.334,
        0.333,
        0.273,
        0.298,
        -s * 0.38,
      );
  }
  function field(m, v) {
    m.use("stone").box(
      v === 0 ? "#9f7337" : "#754d2e",
      0,
      0.014,
      0,
      1.031,
      0.048,
      0.976,
    );
    if (v === 2)
      for (const x of [-0.336, 0, 0.336])
        for (const z of [-0.217, 0.231]) {
          m.hinge().use("wood").pole(timber, x, 0.126, z, 0.052, 0.224, 0.052);
          m.hinge("crop-" + x + "-" + z, [x, 0.125, z])
            .use("foliage")
            .stone(canopy[1], x, 0.264, z, 0.29, 0.28, 0.314);
        }
    else
      for (let i = -2; i <= 2; i++) {
        m.hinge("crop-" + i, [i * 0.202, 0.034, 0])
          .use("foliage")
          .box(
            v ? canopy[1] : i % 2 ? "#dbac45" : "#e3c365",
            i * 0.202,
            v ? 0.109 : 0.081,
            0,
            0.144,
            v ? 0.196 : 0.102,
            0.91,
          );
        if (v)
          for (const s of signs)
            m.hinge()
              .use("wood", 1)
              .pole(wood, i * 0.202, 0.152, s * 0.46, 0.036, 0.304, 0.036);
      }
  }
  function bridge(m, v) {
    const arched = v === 1;
    m.use(arched ? "stone" : "wood").box(
      arched ? "#84664a" : wood,
      0,
      0.071,
      0,
      1.061,
      0.121,
      1.795,
    );
    for (let i = -4; i <= 4; i++)
      m.use(arched ? "stone" : "wood", 1).box(
        arched ? sail : i % 2 ? wood : "#ae7740",
        0,
        0.142,
        i * 0.191,
        1.109,
        0.041,
        0.172,
      );
    for (const s of signs) {
      m.use(arched ? "stone" : "wood").box(
        arched ? "#dbad7e" : timber,
        s * 0.513,
        0.253,
        0,
        0.073,
        0.076,
        1.839,
      );
      for (const end of signs)
        m.box(
          arched ? "#c79d70" : timber,
          s * 0.513,
          0.163,
          end * 0.796,
          0.128,
          0.326,
          0.128,
        );
      if (arched)
        for (let i = -2; i <= 2; i++)
          m.box("#d6b285", s * 0.513, 0.159, i * 0.343, 0.096, 0.181, 0.12);
      if (v === 2) {
        for (let i = -1; i <= 1; i++)
          m.box(wood, s * 0.504, 0.512, i * 0.793, 0.097, 0.832, 0.097);
        m.box(red, s * 0.503, 0.723, 0, 0.057, 0.289, 1.713);
      }
    }
    // Keep the lane's center clear for units standing on the bridge.
    if (v === 2)
      for (const s of signs)
        m.use("wood").gable(
          "#aa4231",
          s * 0.517,
          0.995,
          0,
          0.253,
          0.186,
          1.763,
        );
  }
  return family({ pine, oak, cypress, rock, field, bridge });
}
