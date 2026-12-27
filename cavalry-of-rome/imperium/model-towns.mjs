// The +Z face carries doors, notices and shop stalls. Baked recipes share
// materials across regions but their plans, crests and skylines are authored.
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
const pi = Math.PI;
const sides = [-1, 1];
const stone = "#cfb68b",
  chalk = "#ffebbb",
  ash = "#83705c",
  slate = "#515e68",
  grain = "#ebaf40";
export function masonry({ biome }) {
  const arid = biome === "desert" || biome === "ochre",
    frost = biome === "alpine";
  const wall = arid ? "#f2c889" : "#f0d9ab",
    roof = frost ? "#8d5042" : arid ? "#b65b30" : "#ba4527";
  const cap = frost ? "#f9f1d8" : arid ? "#e69253" : "#df6b40";
  function foundation(m, w = 1.88, d = 1.53) {
    m.use("stone").box(ash, 0, 0.045, 0, w, 0.09, d);
    m.box(stone, 0, 0.107, 0, w - 0.08, 0.048, d - 0.07);
    m.use("stone", 1).box(chalk, 0, 0.055, d * 0.5, 0.56, 0.11, 0.17);
  }
  function roofline(m, x, y, z, w, d, c = roof) {
    const h = Math.min(0.33, w * 0.262);
    m.use("wood").box(timber, x, y, z, w + 0.08, 0.05, d + 0.075);
    m.use("stone").gable(c, x, y + h / 2 + 0.018, z, w + 0.115, h, d + 0.102);
    m.use("stone", 1).box(
      c === roof ? cap : chalk,
      x,
      y + h + 0.016,
      z,
      0.062,
      0.055,
      d + 0.149,
    );
    for (const face of sides) {
      const front = z + face * (d / 2 + 0.054);
      for (const side of sides)
        m.use("stone", 1).rod(
          chalk,
          [x + side * (w / 2 + 0.058), y + 0.018, front],
          [x, y + h + 0.02, front],
          0.032,
          "box",
        );
    }
  }
  function hall(m, x, z, w, h, d, y = 0.13, c = roof) {
    const front = z + d * 0.5;
    m.use("plaster").box(wall, x, y + h / 2, z, w, h, d);
    m.use("wood").box(
      timber,
      x,
      y + h * 0.29,
      front,
      0.231 * w,
      0.58 * h,
      0.026,
    );
    m.use("stone", 1).box(
      ash,
      x,
      y + h * 0.595,
      front + 0.01,
      0.308 * w,
      0.049,
      0.05,
    );
    for (const side of sides) {
      m.use("wood", 1).box(
        dark,
        x + side * w * 0.311,
        y + 0.59 * h,
        front,
        0.126 * w,
        0.226 * h,
        0.026,
      );
      m.use("stone", 2).box(
        chalk,
        x + side * w * 0.311,
        y + 0.47 * h,
        front + 0.008,
        0.16 * w,
        0.04,
        0.059,
      );
    }
    roofline(m, x, y + h, z, w, d, c);
  }
  function silo(m, x, z, w, h, y = 0.13) {
    m.use("stone").pole(wall, x, y + h / 2, z, w, h, w);
    m.use("wood").pole(wood, x, y + h - 0.04, z, w + 0.046, 0.084, w + 0.046);
    m.use("stone").cone(
      grain,
      x,
      y + h + w * 0.31,
      z,
      w + 0.13,
      w * 0.63,
      w + 0.13,
    );
    m.use("wood", 1).pole(wood, x, y + 0.154, z, w + 0.027, 0.061, w + 0.027);
    m.use("wood", 1).box(
      dark,
      x,
      y + h - 0.235,
      z + w * 0.495,
      0.074,
      0.17,
      0.033,
    );
    m.use("metal", 2).orb(brass, x, y + h + w * 0.631, z, 0.064, 0.072, 0.064);
  }
  function granary(m, v) {
    foundation(m);
    if (v === 0) {
      // Tibur's conical bin roofs flank a low loading hall.
      for (const s of sides) silo(m, 0.466 * s, -0.269, 0.66, 1.1);
      hall(m, 0, 0.369, 1.14, 0.542, 0.55);
    } else if (v === 1) {
      for (let i = -1; i < 2; i++)
        for (const s of sides) {
          m.use("stone").taper(
            stone,
            0.58 * i,
            0.31,
            s * 0.374,
            0.245,
            0.36,
            0.245,
          );
          m.box(chalk, 0.58 * i, 0.477, s * 0.374, 0.293, 0.075, 0.293);
        }
      hall(m, 0, 0, 1.54, 0.693, 0.972, 0.51);
      for (let i = 0; i < 4; i++)
        m.use("wood").box(
          i % 2 ? timber : wood,
          0,
          0.17 + i * 0.05,
          0.753 - i * 0.07,
          0.39,
          0.1 + i * 0.1,
          0.087,
        );
    } else if (v === 2) {
      silo(m, 0, -0.332, 0.68, 1.06);
      for (const s of sides) {
        hall(m, 0.611 * s, -0.017, 0.444, 0.642, 1.08);
        m.use("stone").box(stone, 0.545 * s, 0.325, 0.584, 0.552, 0.39, 0.13);
      }
      m.use("wood").box(wood, 0, 0.355, 0.595, 0.56, 0.45, 0.074);
    } else {
      m.use("stone").box(ash, -0.19, 0.343, -0.17, 1.19, 0.426, 0.91);
      hall(m, -0.19, -0.17, 1.19, 0.583, 0.92, 0.556);
      silo(m, 0.652, -0.301, 0.485, 1.33);
      m.use("wood").box(wood, -0.19, 0.355, 0.548, 0.44, 0.079, 0.776, 0, 0.58);
      for (const s of sides)
        m.use("wood", 1).box(
          timber,
          -0.19 + s * 0.215,
          0.41,
          0.548,
          0.046,
          0.058,
          0.775,
          0,
          0.58,
        );
    }
    // A sheaf-shaped bronze door plate identifies every store.
    const z = [0.663, 0.511, 0.646, 0.315][v],
      x = v === 3 ? -0.19 : 0;
    const y = [0.35, 0.74, 0.335, 0.77][v];
    for (let i = -1; i < 2; i++)
      m.use("metal", 1).orb(
        gild,
        x + i * 0.039,
        y,
        z,
        0.047,
        0.158,
        0.032,
        -i * 0.417,
      );
  }
  function oven(m, x, z, r, h) {
    m.use("stone").taper(slate, x, 0.13 + h * 0.5, z, r, h, r);
    m.pole(ash, x, 0.099 + h, z, r * 0.84, 0.112, r * 0.84);
    m.pole(dark, x, 0.16 + h, z, r * 0.61, 0.027, r * 0.61);
    m.use("stone", 1).pole(
      ash,
      x,
      0.13 + h * 0.55,
      z,
      r * 0.91,
      0.076,
      r * 0.91,
    );
    m.use("metal", 2).pole(
      iron,
      x,
      0.13 + h * 0.26,
      z,
      r * 0.97,
      0.04,
      r * 0.97,
    );
  }
  function foundry(m, v) {
    foundation(m);
    if (v === 0) {
      for (const s of sides) oven(m, s * 0.34, -0.336, 0.354, 1.54);
      hall(m, 0, 0.264, 1.18, 0.653, 0.71, 0.13, slate);
    } else if (v === 1) {
      oven(m, -0.441, -0.194, 0.719, 1.14);
      hall(m, 0.38, -0.137, 0.667, 0.733, 0.867, 0.13, slate);
      m.use("stone").orb(ash, -0.411, 0.421, 0.258, 0.844, 0.807, 0.81);
    } else if (v === 2) {
      for (let i = -1; i < 2; i++)
        oven(m, i * 0.446, -0.41, 0.281, i ? 0.86 : 1.38);
      for (const s of sides) {
        m.use("wood").box(timber, s * 0.604, 0.519, 0.527, 0.103, 0.81, 0.103);
        m.use("stone").box(ash, s * 0.604, 0.519, -0.165, 0.107, 0.81, 0.118);
      }
      roofline(m, 0, 0.906, 0.211, 1.38, 1.02, slate);
      m.use("stone").box(slate, 0, 0.435, 0.234, 0.69, 0.61, 0.735);
    } else {
      hall(m, -0.41, -0.07, 0.679, 0.59, 0.922);
      oven(m, 0.334, -0.084, 0.812, 1.71);
      m.use("stone").box(ash, 0.334, 0.496, 0.407, 0.61, 0.732, 0.464);
    }
    const x = [0, -0.413, 0, 0.333][v];
    m.use("stone").box(dark, x, 0.339, 0.622, 0.362, 0.425, 0.086);
    m.use("metal").box("#ef591f", x, 0.323, 0.67, 0.248, 0.313, 0.02);
    m.use("metal", 1).orb("#ffda52", x, 0.269, 0.688, 0.134, 0.254, 0.057);
    m.use("stone", 1).box(ash, x, 0.561, 0.635, 0.457, 0.097, 0.169);
    m.use("wood", 1).pole(wood, 0.743, 0.25, 0.49, 0.187, 0.249, 0.187);
    m.use("metal", 1).box(iron, 0.743, 0.397, 0.49, 0.308, 0.105, 0.12);
  }
  function stall(m, x, z, w, h, c, d) {
    for (const i of sides)
      for (const j of sides)
        m.use("wood").pole(
          timber,
          x + i * (w * 0.5 - 0.052),
          0.13 + (h - j * 0.083) * 0.5,
          z + j * (d * 0.5 - 0.049),
          0.045,
          h - j * 0.083,
          0.045,
        );
    const stripes = 5;
    for (let i = 0; i < stripes; i++)
      m.use("cloth").box(
        i % 2 ? sail : c,
        x + ((i + 0.5) / stripes - 0.5) * w,
        0.13 + h,
        z,
        w / stripes,
        0.075,
        d + 0.07,
        0,
        0.18 / d,
      );
    m.use("wood").box(wood, x, 0.268, z + 0.088, w * 0.84, 0.285, d * 0.42);
    for (let i = -1; i <= 1; i++)
      m.use("paint", 1).orb(
        [grain, "#7ca43b", red][i + 1],
        x + i * w * 0.235,
        0.422,
        z + 0.094,
        0.232 * w,
        0.115,
        d * 0.35,
      );
  }
  function market(m, v) {
    foundation(m);
    if (v === 0)
      for (const s of sides) {
        hall(m, 0.432 * s, -0.324, 0.733, 0.783, 0.582);
        stall(m, 0.432 * s, 0.335, 0.806, 0.572, red, 0.651);
      }
    if (v === 1) {
      hall(m, -0.505, -0.069, 0.532, 1.04, 0.996, 0.13, slate);
      stall(m, 0.318, 0.116, 1.092, 0.819, blue, 0.932);
    }
    if (v === 2) {
      for (const i of sides)
        for (const j of sides)
          stall(
            m,
            i * 0.419,
            j * 0.346,
            0.762,
            j < 0 ? 0.866 : 0.56,
            i < 0 ? red : "#359789",
            0.588,
          );
      m.use("wood").pole(wood, 0, 0.819, 0, 0.069, 1.39, 0.069);
      m.use("metal").cone(gild, 0, 1.58, 0, 0.177, 0.237, 0.177);
    }
    if (v === 3) {
      m.use("plaster").box(wall, 0, 0.552, -0.442, 1.54, 0.844, 0.347);
      for (let i = -2; i <= 2; i++)
        m.pole(chalk, i * 0.353, 0.546, 0.106, 0.125, 0.831, 0.125);
      roofline(m, 0, 0.958, -0.184, 1.58, 0.844);
      stall(m, 0, 0.438, 1.344, 0.47, grain, 0.362);
    }
  }
  function villa(m, v) {
    const f = frost ? slate : roof;
    if (v === 0) {
      hall(m, -0.194, -0.105, 0.628, 0.532, 0.726, 0, f);
      hall(m, 0.292, 0.099, 0.437, 0.327, 0.575, 0, f);
    } else if (v === 1) {
      hall(m, 0, -0.235, 0.971, 0.413, 0.43, 0, f);
      for (const s of sides) hall(m, s * 0.386, 0.179, 0.22, 0.34, 0.429, 0, f);
      m.use("stone").box(stone, 0, 0.033, 0.194, 0.561, 0.06, 0.429);
      m.box("#478783", 0, 0.072, 0.164, 0.282, 0.027, 0.198);
    } else if (v === 2) {
      hall(m, 0.184, -0.063, 0.51, 0.631, 0.757, 0, f);
      m.use("wood").box(wood, -0.212, 0.343, -0.114, 0.418, 0.081, 0.712);
      for (const i of sides) {
        m.pole(timber, -0.382, 0.149, i * 0.309 - 0.111, 0.058, 0.304, 0.058);
        m.pole(wood, -0.194 + i * 0.116, 0.137, 0.354, 0.205, 0.274, 0.202);
        m.use("metal", 1).pole(
          iron,
          -0.194 + i * 0.116,
          0.202,
          0.354,
          0.218,
          0.044,
          0.219,
        );
        m.use("wood");
      }
    } else {
      hall(m, 0, 0.045, 0.788, 0.407, 0.712, 0, f);
      m.use("stone").box(stone, -0.179, 0.417, -0.207, 0.351, 0.834, 0.353);
      roofline(m, -0.179, 0.834, -0.207, 0.357, 0.372, f);
      m.use("wood", 1).box(dark, -0.181, 0.679, -0.031, 0.09, 0.127, 0.021);
    }
  }
  function battlement(m, x, z, w, h, round, capped = false) {
    const form = round ? "pole" : "box";
    m.use("stone")[form](wall, x, 0.13 + h / 2, z, w, h, w);
    m[form](ash, x, 0.13 + h - 0.06, z, w + 0.056, 0.066, w + 0.056);
    m[form](chalk, x, 0.13 + h + 0.02, z, w + 0.088, 0.103, w + 0.088);
    m.use("wood", 1).box(
      dark,
      x,
      0.13 + h * 0.701,
      z + w * 0.5,
      0.055,
      0.187,
      0.035,
    );
    if (capped) {
      if (round)
        m.use("stone").cone(
          roof,
          x,
          0.13 + h + w * 0.446 + 0.055,
          z,
          w + 0.157,
          w * 0.913,
          w + 0.157,
        );
      else roofline(m, x, 0.13 + h + 0.082, z, w + 0.03, w + 0.03);
    } else {
      for (let i = 0; i < 4; i++) {
        const a = i * pi * 0.5 + pi * 0.25;
        m.use("stone", 1).box(
          chalk,
          x + Math.sin(a) * w * 0.49,
          h + 0.253,
          z + Math.cos(a) * w * 0.49,
          w * 0.267,
          0.126,
          w * 0.267,
        );
      }
    }
  }
  function watch(m, v) {
    foundation(m, 1.54, 1.36);
    if (v === 0) {
      battlement(m, -0.241, -0.117, 0.632, 1.63, false, true);
      hall(m, 0.331, 0.084, 0.479, 0.56, 0.798);
    } else if (v === 1) {
      battlement(m, 0, 0, 0.838, 1.28, true);
      m.use("metal").pole(iron, 0, 1.55, 0, 0.5, 0.22, 0.5);
      m.use("paint").cone("#e25624", 0, 1.906, 0, 0.407, 0.528, 0.407);
      m.cone("#ffb43e", 0.138, 1.814, 0.013, 0.173, 0.333, 0.163, -0.314);
    } else if (v === 2) {
      for (const s of sides)
        battlement(
          m,
          s * 0.418,
          -0.127,
          0.478,
          1.37 + s * 0.209,
          true,
          s === 1,
        );
      m.use("stone").box(stone, 0, 0.581, -0.122, 0.506, 0.906, 0.336);
      m.use("wood").box(timber, 0, 0.442, 0.058, 0.271, 0.63, 0.056);
    } else {
      for (const a of sides)
        for (const b of sides)
          m.use("wood").box(
            timber,
            0.337 * a,
            0.819,
            0.337 * b,
            0.094,
            1.385,
            0.094,
          );
      for (const s of sides)
        m.use("wood").rod(
          wood,
          [-0.346 * s, 0.152, 0.362],
          [0.346 * s, 1.348, 0.362],
          0.076,
          "box",
        );
      m.box(wood, 0, 1.385, 0, 0.903, 0.108, 0.903);
      m.box(wood, 0, 1.511, 0, 0.829, 0.264, 0.829);
      m.box(dark, 0, 1.728, 0, 0.713, 0.17, 0.713);
      roofline(m, 0, 1.831, 0, 0.91, 0.91);
    }
  }
  function shrine(m, x, z, w, h, d, y = 0.13) {
    m.use("stone").box(
      wall,
      x,
      y + h / 2,
      z - d * 0.094,
      w * 0.738,
      h,
      d * 0.672,
    );
    const count = w > 1 ? 6 : 4;
    for (let n = 0; n < count; n++)
      for (const s of sides) {
        const px = x + w * 0.87 * (n / (count - 1) - 0.5),
          pz = z + s * d * 0.419,
          r = (w / count) * 0.535;
        m.use("stone").pole(chalk, px, y + h / 2, pz, r, h, r);
        m.use("stone", 1).pole(
          stone,
          px,
          y + h - 0.046,
          pz,
          r * 1.42,
          0.089,
          r * 1.42,
        );
        m.use("stone", 2).pole(
          stone,
          px,
          y + 0.064,
          pz,
          r * 1.34,
          0.124,
          r * 1.34,
        );
      }
    m.use("stone").box(chalk, x, y + h + 0.045, z, w + 0.049, 0.107, d);
    roofline(m, x, y + h + 0.094, z, w, d);
    m.use("wood").box(
      timber,
      x,
      y + 0.391 * h,
      z + 0.251 * d,
      w * 0.252,
      0.776 * h,
      0.039,
    );
    m.use("metal", 1).orb(
      gild,
      x,
      y + h + 0.156,
      z + 0.5 * d + 0.056,
      w * 0.108,
      0.122,
      0.049,
    );
  }
  function temple(m, v) {
    foundation(m);
    m.use("stone").box(chalk, 0, 0.185, 0, 1.684, 0.11, 1.358);
    m.box(stone, 0, 0.302, 0, 1.58, 0.131, 1.278);
    if (v === 0) shrine(m, 0, 0, 1.451, 1.039, 1.187, 0.36);
    if (v === 1) {
      for (let n = 0; n < 10; n++) {
        const a = (n * pi) / 5;
        m.pole(
          chalk,
          Math.sin(a) * 0.596,
          0.796,
          Math.cos(a) * 0.596,
          0.122,
          0.868,
          0.122,
        );
      }
      m.pole(stone, 0, 0.811, 0, 0.721, 0.891, 0.721);
      m.pole(chalk, 0, 1.255, 0, 1.461, 0.112, 1.461);
      m.orb("#609388", 0, 1.292, 0, 1.331, 0.935, 1.331);
      m.use("metal").cone(gild, 0, 1.84, 0, 0.155, 0.262, 0.155);
    }
    if (v === 2) {
      shrine(m, 0, -0.149, 0.833, 0.815, 0.786, 0.365);
      for (const s of sides) {
        m.use("stone").taper(
          stone,
          s * 0.644,
          0.986,
          0.378,
          0.201,
          1.249,
          0.201,
        );
        m.use("metal").cone(gild, s * 0.644, 1.726, 0.378, 0.195, 0.235, 0.195);
      }
    }
    if (v === 3)
      for (const s of sides)
        shrine(m, 0.401 * s, 0, 0.673, s < 0 ? 0.704 : 0.934, 1.012, 0.365);
    for (let j = 0; j < 3; j++)
      m.use("stone").box(
        j % 2 ? chalk : stone,
        0,
        0.155 + j * 0.096,
        0.835 - 0.091 * j,
        0.694,
        0.104,
        0.12,
      );
  }
  function enclosure(m, sidesCount, radius, palisade) {
    const angle = (2 * pi) / sidesCount,
      width = 2 * radius * Math.tan(angle * 0.5);
    for (let i = 0; i < sidesCount; i++) {
      const a = i * angle,
        x = radius * Math.sin(a),
        z = radius * Math.cos(a);
      m.use(palisade ? "wood" : "stone").box(
        palisade ? wood : stone,
        x,
        0.383,
        z,
        width + 0.007,
        0.533,
        0.145,
        0,
        0,
        a,
      );
      m.box(
        palisade ? timber : chalk,
        x,
        0.681,
        z,
        width + 0.015,
        0.091,
        0.168,
        0,
        0,
        a,
      );
      if (palisade)
        for (const f of [-0.38, 0, 0.38])
          m.use("wood", 1).cone(
            timber,
            x + f * width * Math.cos(a),
            0.82,
            z - f * width * Math.sin(a),
            0.134,
            0.204,
            0.143,
          );
    }
    m.use("wood").box(timber, 0, 0.395, radius + 0.081, 0.37, 0.499, 0.089);
    m.orb(timber, 0, 0.571, radius + 0.081, 0.369, 0.271, 0.093);
    for (const s of sides)
      m.use("metal", 1).box(
        brass,
        0,
        0.38 + s * 0.097,
        radius + 0.139,
        0.397,
        0.049,
        0.033,
      );
  }
  function compound(m, v, city) {
    if (v % 2 === 0) m.use("stone").pole(ash, 0, 0.067, 0, 2.072, 0.134, 2.072);
    else m.use("stone").box(ash, 0, 0.067, 0, 1.881, 0.134, 1.836);
    const radius = v % 2 === 0 ? 0.771 : 0.82;
    enclosure(m, v % 2 === 0 ? 8 : 4, radius, !city && v === 1);
    if (city && v === 0) {
      for (const a of sides)
        for (const b of sides)
          battlement(
            m,
            a * 0.565,
            b * 0.565,
            0.343,
            b === 1 ? 0.713 : 1.05,
            true,
            b < 0,
          );
      hall(m, 0, 0.276, 0.576, 0.591, 0.376);
      battlement(m, 0, -0.18, 0.703, 1.401, false, true);
    } else if (city && v === 1) {
      shrine(m, 0, -0.178, 1.109, 1.037, 0.779);
      for (const s of sides) battlement(m, s * 0.55, 0.527, 0.302, 0.706, true);
      m.use("stone").orb("#6aa497", 0, 1.448, -0.236, 0.754, 0.829, 0.754);
    } else if (city && v === 2) {
      for (let i = 0; i < 10; i++) {
        const a = (pi * i) / 5,
          x = 0.547 * Math.sin(a),
          z = 0.547 * Math.cos(a);
        m.use("plaster").box(wall, x, 0.63, z, 0.371, 1.004, 0.229, 0, 0, a);
        m.box(chalk, x, 1.163, z, 0.391, 0.077, 0.26, 0, 0, a);
        m.use("wood", 1).box(
          dark,
          x * 1.214,
          0.928,
          z * 1.214,
          0.123,
          0.251,
          0.044,
          0,
          0,
          a,
        );
      }
      m.use("stone").pole(grain, 0, 0.235, 0, 0.827, 0.216, 0.827);
    } else if (city) {
      m.use("plaster").box(wall, 0, 0.456, -0.221, 1.343, 0.65, 0.893);
      shrine(m, 0, -0.221, 1.04, 0.74, 0.716, 0.778);
      for (const s of sides) hall(m, s * 0.426, 0.434, 0.481, 0.624, 0.46);
    } else if (v === 0) {
      for (const s of sides)
        battlement(m, s * 0.544, -0.486, 0.412, 1.096, false);
      hall(m, 0, 0.029, 0.669, 0.811, 0.81);
    } else if (v === 1) {
      for (const s of sides)
        hall(m, s * 0.338, -0.114, 0.628, s < 0 ? 0.746 : 0.487, 1.032);
    } else if (v === 2) {
      for (const s of sides)
        battlement(m, s * 0.414, 0.516, 0.421, 1.082, true, true);
      hall(m, 0, -0.313, 0.924, 0.569, 0.472);
    } else {
      battlement(m, -0.244, -0.184, 0.857, 1.26, false);
      battlement(m, 0.418, 0.301, 0.457, 0.891, true, true);
    }
  }
  return family({
    granary,
    market,
    foundry,
    temple,
    villa,
    watch,
    fort: (m, v) => compound(m, v, false),
    city: (m, v) => compound(m, v, true),
  });
}
