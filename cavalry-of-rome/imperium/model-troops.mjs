import {
  family,
  wood,
  timber,
  dark,
  gild,
  brass,
  iron,
  hide,
  sail,
  red,
  blue,
} from "./model-craft.mjs";
const signs = [-1, 1],
  pi = Math.PI,
  silver = "#d9dbd0";

function mount(m, v, roman, cloth, metal) {
  const coat = (
    roman
      ? ["#87442b", "#c7945a", "#e6dabf", "#4d3024"]
      : ["#47505b", "#985434", "#242a36", "#d5c5a9"]
  )[v];
  const hair = v === 1 ? "#f3d490" : "#2c2120",
    heavy = roman ? v === 2 : v === 0;
  const saddle = roman ? "#9e2531" : "#184464";
  m.hinge("horse", [0, 0.76, 0]).use("leather");
  // Interlocking barrel, hindquarters, withers, girth and visible saddle.
  m.orb(coat, 0, 0.793, -0.036, 0.516, 0.476, 1.169);
  m.orb(coat, 0, 0.807, -0.407, 0.543, 0.555, 0.612);
  m.orb(coat, 0, 0.801, 0.348, 0.51, 0.557, 0.524);
  m.use("cloth").orb(saddle, 0, 0.968, -0.083, 0.593, 0.231, 0.692);
  m.use("leather").orb(hide, 0, 1.042, -0.122, 0.488, 0.149, 0.508);
  for (const a of signs) {
    m.hinge("horse", [0, 0.76, 0])
      .use("cloth")
      .box(
        cloth,
        a * 0.263,
        0.831,
        -0.081,
        0.083,
        0.359,
        0.592,
        0,
        0,
        a * 0.076,
      );
    m.use("metal", 1).box(
      gild,
      a * 0.304,
      0.687,
      -0.088,
      0.026,
      0.031,
      0.561,
      0,
      0,
      a * 0.076,
    );
    m.use("leather", 1).box(
      timber,
      a * 0.257,
      0.792,
      0.206,
      0.041,
      0.407,
      0.059,
      0,
      0.148,
    );
    if (v === 3)
      m.use("leather").orb(wood, a * 0.264, 0.913, -0.452, 0.198, 0.289, 0.31);
    if (heavy)
      for (let j = 0; j < 3; j++)
        m.use("metal").box(
          j % 2 ? metal : iron,
          a * 0.238,
          0.677 + 0.105 * j,
          0.349,
          0.083,
          0.142,
          0.318,
          0,
          0.107,
        );
    for (const b of signs) {
      const top = [a * 0.157, 0.799, b * 0.369],
        leg = "leg" + (b === 1 ? "F" : "B") + (a === 1 ? "R" : "L");
      const knee = [a * 0.171, 0.429, b * 0.372 + (b > 0 ? 0.034 : -0.122)];
      const ankle = [a * 0.171, 0.152, b * 0.366 + (b > 0 ? 0.008 : -0.036)];
      const toe = [a * 0.171, 0.067, ankle[2] + 0.034];
      m.hinge(leg, top).use("leather");
      m.rod(coat, top, knee, b === 1 ? 0.158 : 0.186);
      m.orb(coat, ...knee, 0.123, 0.158, 0.122);
      m.rod(coat, knee, ankle, 0.079);
      m.orb(v === 2 ? coat : sail, ...ankle, 0.104, 0.123, 0.114);
      m.taper(hair, ...toe, 0.136, 0.134, 0.177);
    }
  }
  m.hinge("tail", [0, 0.971, -0.631]).use("leather");
  m.orb(hair, 0, 0.721, -0.729, 0.146, 0.72, 0.188, 0, 0.439);
  m.orb(hair, 0, 0.378, -0.831, 0.14, 0.391, 0.165, 0, 0.103);
  m.hinge("neck", [0, 0.868, 0.331]).use("leather");
  m.orb(coat, 0, 1.136, 0.471, 0.392, 0.855, 0.413, 0, 0.443);
  m.orb(hair, 0, 1.263, 0.327, 0.176, 0.704, 0.159, 0, 0.536);
  m.orb(coat, 0, 1.481, 0.706, 0.342, 0.397, 0.644, 0, 0.431);
  m.orb(hair, 0, 1.35, 0.945, 0.309, 0.239, 0.207, 0, 0.31);
  m.orb(hide, 0, 1.405, 0.855, 0.347, 0.251, 0.103, 0, 0.366);
  if (heavy)
    m.use("metal").orb(metal, 0, 1.604, 0.753, 0.239, 0.129, 0.419, 0, 0.437);
  if (v === 1)
    m.use("cloth").cone(cloth, 0, 1.758, 0.573, 0.168, 0.39, 0.192, 0, -0.305);
  for (const s of signs) {
    m.use("leather").cone(
      coat,
      s * 0.106,
      1.681,
      0.576,
      0.119,
      0.261,
      0.12,
      -s * 0.154,
    );
    m.use("leather", 1).orb(dark, s * 0.158, 1.521, 0.745, 0.061, 0.066, 0.056);
    m.rod(hide, [s * 0.156, 1.39, 0.875], [s * 0.154, 1.598, 0.569], 0.024);
    m.use("metal", 1).orb(brass, s * 0.17, 1.399, 0.842, 0.055, 0.061, 0.057);
    m.use("leather", 1).rod(
      timber,
      [s * 0.169, 1.391, 0.844],
      [s * 0.23, 1.264, 0.164],
      0.021,
    );
  }
  if (v === 0 || v === 3)
    m.use("cloth", 1).rod(sail, [0, 1.651, 0.732], [0, 1.491, 0.931], 0.053);
}
function helmet(m, v, roman, y, metal, cloth, light) {
  const line = roman ? gild : silver,
    h = y + 1.112;
  if (light && v < 2) {
    m.use("cloth").orb(cloth, 0, h - 0.047, -0.061, 0.394, 0.369, 0.378);
    m.use("leather").orb(hide, 0, h + 0.056, 0.039, 0.375, 0.119, 0.36);
    if (!roman && v === 0) {
      // Sheepskin cap, downturned ear flaps and a hunting plume.
      m.use("leather").orb(timber, 0, h + 0.102, -0.042, 0.421, 0.173, 0.411);
      for (const s of signs)
        m.orb(wood, s * 0.17, h - 0.05, 0, 0.091, 0.241, 0.185);
      m.use("cloth").orb(
        sail,
        -0.156,
        h + 0.218,
        -0.042,
        0.084,
        0.288,
        0.095,
        0.319,
      );
    } else if (v === 1)
      m.use("cloth").cone(
        cloth,
        -0.061,
        h + 0.161,
        -0.077,
        0.279,
        0.298,
        0.341,
        0.493,
        -0.387,
      );
    else m.use("leather").orb(timber, 0, h + 0.098, -0.121, 0.27, 0.216, 0.305);
    return;
  }
  m.use("metal").orb(metal, 0, h, -0.023, 0.381, 0.304, 0.398);
  m.pole(line, 0, h - 0.019, 0, 0.41, 0.053, 0.422);
  for (const s of signs)
    m.use("metal", 1).box(
      iron,
      s * 0.142,
      h - 0.123,
      0.067,
      0.056,
      0.179,
      0.12,
      0,
      0.271,
    );
  if (roman) {
    m.use("metal").box(
      metal,
      0,
      h - 0.133,
      -0.149,
      0.371,
      0.095,
      0.166,
      0,
      0.374,
    );
    if (v === 1) {
      // Officer's transverse horsehair crest.
      for (let i = -2; i <= 2; i++) {
        m.use("cloth").box(
          i % 2 ? cloth : sail,
          i * 0.126,
          h + 0.245 - i * i * 0.017,
          -0.024,
          0.144,
          0.243,
          0.104,
          -i * 0.137,
        );
      }
      m.use("metal", 1).box(gild, 0, h + 0.115, -0.022, 0.592, 0.061, 0.088);
    } else if (v === 2) {
      for (const s of signs)
        m.use("metal").orb(
          gild,
          s * 0.204,
          h + 0.102,
          -0.058,
          0.064,
          0.311,
          0.176,
          -s * 0.472,
          -0.13,
        );
      m.use("cloth").orb(
        cloth,
        0,
        h + 0.219,
        -0.136,
        0.133,
        0.265,
        0.494,
        0,
        -0.464,
      );
    } else {
      m.use("cloth").orb(
        cloth,
        0,
        h + 0.154,
        -0.072,
        0.106,
        v === 3 ? 0.189 : 0.272,
        v === 3 ? 0.321 : 0.482,
        0,
        -0.194,
      );
      if (v === 0)
        m.orb(cloth, 0, h + 0.112, -0.277, 0.071, 0.332, 0.154, 0, 0.383);
    }
  } else {
    if (v === 0)
      m.use("metal").cone(metal, 0, h + 0.123, -0.011, 0.317, 0.369, 0.327);
    if (v === 1)
      for (const s of signs)
        m.use("metal").cone(
          sail,
          s * 0.211,
          h + 0.104,
          0,
          0.115,
          0.278,
          0.123,
          -s * 0.557,
        );
    if (v === 2)
      m.use("cloth").orb(
        cloth,
        0,
        h + 0.178,
        -0.134,
        0.236,
        0.202,
        0.465,
        0,
        -0.471,
      );
    if (v === 3)
      m.use("metal").cone(
        gild,
        0,
        h + 0.188,
        -0.021,
        0.134,
        0.32,
        0.155,
        0,
        -0.188,
      );
    m.use("metal", 1).box(iron, 0, h - 0.119, 0.155, 0.042, 0.155, 0.059);
  }
}
function shield(m, v, roman, mounted, y, metal, cloth, light, skin) {
  const x = mounted ? -0.344 : -0.23,
    z = mounted ? 0.194 : 0.272,
    h = y + 0.652,
    diam = light ? 0.354 : mounted ? 0.483 : 0.539;
  const trim = roman ? gild : silver;
  m.hinge("shield", [-0.197, y + 0.782, 0]);
  m.use("skin").rod(skin, [-0.19, y + 0.795, 0], [x, h, z - 0.04], 0.115);
  const rectangular = roman && !light && !mounted && (v === 0 || v === 1);
  const shape = rectangular ? "box" : "orb",
    height = rectangular ? 0.77 : light ? 0.34 : diam * (v % 2 ? 1.29 : 1.07);
  m.use("metal")[shape](trim, x, h, z, diam, height, 0.102);
  m.use("paint")[shape](
    cloth,
    x,
    h,
    z + 0.024,
    diam * 0.882,
    height * 0.894,
    0.105,
  );
  m.use("metal").orb(metal, x, h, z + 0.084, 0.162, 0.161, 0.095);
  for (const s of signs) {
    if (v === 2 || !roman)
      m.use("metal", 1).box(
        trim,
        x + s * diam * 0.166,
        h,
        z + 0.077,
        0.035,
        height * 0.598,
        0.019,
        s * 0.263,
      );
    else {
      m.use("metal", 1).box(
        gild,
        x,
        h + s * height * 0.231,
        z + 0.076,
        0.028,
        height * 0.355,
        0.022,
      );
      for (const j of signs)
        m.use("metal", 2).box(
          trim,
          x + s * diam * 0.209,
          h + j * 0.059,
          z + 0.083,
          0.151,
          0.028,
          0.024,
          j * s * 0.478,
        );
    }
  }
}
function arms(m, v, roman, mounted, y, metal, cloth, light, skin) {
  const x = mounted ? 0.342 : 0.251,
    z = mounted ? 0.177 : 0.193;
  const hand = [x, y + 0.649, z],
    shoulder = [0.182, y + 0.804, 0.015];
  m.hinge("weapon", shoulder).use("skin");
  m.rod(skin, shoulder, hand, 0.119);
  m.orb(skin, ...hand, 0.144, 0.138, 0.147);
  m.use("metal", 1).rod(metal, [x - 0.056, y + 0.694, z - 0.069], hand, 0.138);
  if (light && v === 1) {
    // Curved bow, taut string, nocked arrow.
    m.use("wood");
    for (const s of signs) {
      const knee = [x, y + 0.646 + s * 0.334, z - 0.052],
        tip = [x, y + 0.646 + s * 0.534, z - 0.222];
      m.rod(wood, hand, knee, 0.049);
      if (roman) m.rod(wood, knee, tip, 0.036);
      else {
        const elbow = [x, y + 0.646 + s * 0.457, z - 0.248];
        m.rod(wood, knee, elbow, 0.044);
        m.rod(sail, elbow, tip, 0.036);
      }
    }
    m.use("cloth", 1).rod(
      sail,
      [x, y + 0.112, z - 0.222],
      [x, y + 1.18, z - 0.222],
      0.016,
    );
    m.use("wood").rod(
      wood,
      [x, y + 0.651, z - 0.222],
      [x, y + 0.651, 0.737],
      0.03,
    );
    m.use("metal").cone(
      silver,
      x,
      y + 0.651,
      0.782,
      0.071,
      0.139,
      0.069,
      0,
      pi / 2,
    );
  } else if (light && v === 2) {
    const pouch = [x + 0.062, y + 1.206, z + 0.084];
    for (const s of signs)
      m.use("leather").rod(
        wood,
        hand,
        [pouch[0] + 0.068 * s, pouch[1], pouch[2]],
        0.023,
      );
    m.orb(timber, ...pouch, 0.167, 0.109, 0.142);
  } else if (!mounted && !light && v === 1 && !roman) {
    m.use("wood").pole(wood, x, y + 0.871, z, 0.052, 0.864, 0.052);
    m.use("metal").taper(
      silver,
      x + 0.081,
      y + 1.223,
      z,
      0.235,
      0.254,
      0.121,
      -1.514,
    );
  } else if (!mounted && !light && (v === 2 || v === 1)) {
    m.use("leather").pole(timber, x, y + 0.643, z, 0.066, 0.342, 0.066);
    m.use("metal").box(brass, x, y + 0.769, z, 0.236, 0.038, 0.065);
    m.box(silver, x, y + 1.068, z, 0.103, 0.589, 0.044);
    m.cone(silver, x, y + 1.419, z, 0.114, 0.149, 0.076);
  } else {
    const forward = mounted
      ? v === 1
        ? 0.991
        : v === 3
          ? 0.708
          : 0.255
      : light
        ? 0.12
        : 0.166;
    const length = mounted ? 1.412 : light ? 0.985 : v === 3 ? 1.445 : 1.203;
    const aim = (d) => [
      x,
      y + 0.649 + Math.cos(forward) * d,
      z + Math.sin(forward) * d,
    ];
    m.use("wood").rod(wood, aim(-0.523), aim(length), 0.048);
    m.use("metal").cone(
      silver,
      ...aim(length + 0.093),
      0.107,
      0.208,
      0.106,
      0,
      forward,
    );
    m.use("metal", 1).rod(brass, aim(length - 0.137), aim(length), 0.069);
    if (mounted && v === 3)
      m.use("cloth").box(
        cloth,
        x - 0.119,
        aim(length - 0.085)[1],
        aim(length - 0.085)[2],
        0.273,
        0.16,
        0.028,
        0.16,
        forward,
      );
  }
}
function figure(m, side, rank, v) {
  const roman = side === "attacker",
    mounted = rank === "heavy",
    light = rank === "light";
  const cloth = (
    roman
      ? [red, "#bd2034", "#d93c30", "#be2433"]
      : [blue, "#176ba2", "#187aab", "#205fa0"]
  )[v];
  const metal = roman
    ? [brass, "#c79a58", iron, "#e8b865"][v]
    : ["#687a88", "#ad885b", iron, "#67859a"][v];
  const skin = ["#c18752", "#e5a671", "#a26143", "#c98b5e"][roman ? v : 3 - v];
  const y = mounted ? 0.655 : 0;
  if (mounted) mount(m, v, roman, cloth, metal);
  for (const s of signs) {
    const hip = [s * 0.116, y + 0.487, 0],
      knee = [
        s * (mounted ? 0.283 : 0.125),
        y + 0.282,
        mounted ? 0.097 : s * 0.043,
      ];
    const boot = [
      s * (mounted ? 0.307 : 0.131),
      y + 0.095,
      mounted ? 0.026 : s * 0.077,
    ];
    m.hinge(
      mounted ? "rider" : s < 0 ? "footL" : "footR",
      mounted ? [0, 1.052, -0.072] : hip,
    ).use("leather");
    m.rod(wood, hip, knee, 0.151);
    m.rod(timber, knee, boot, 0.125);
    m.box(dark, boot[0], y + 0.063, boot[2] + 0.051, 0.145, 0.126, 0.226);
    m.use("metal", 1).orb(
      metal,
      knee[0],
      knee[1],
      knee[2] + 0.048,
      0.144,
      0.176,
      0.102,
    );
  }
  m.hinge(
    mounted ? "rider" : "infantry",
    mounted ? [0, 1.052, -0.072] : [0, 0.474, 0],
  );
  m.use("cloth").taper(cloth, 0, y + 0.497, 0, 0.531, 0.227, 0.44);
  m.use(light ? "leather" : "metal").taper(
    light ? timber : metal,
    0,
    y + 0.699,
    0,
    0.352,
    0.392,
    0.311,
    0,
    0,
    0,
  );
  m.orb(light ? hide : iron, 0, y + 0.759, 0.003, 0.444, 0.303, 0.342);
  for (const s of signs)
    m.orb(metal, s * 0.183, y + 0.817, 0, 0.191, 0.151, 0.22);
  if (!light)
    for (let i = 0; i < 3; i++)
      m.use("metal", 1).pole(
        i === 1 ? metal : iron,
        0,
        y + 0.576 + i * 0.073,
        0,
        0.383 + i * 0.021,
        0.048,
        0.331,
      );
  m.use("leather").pole(timber, 0, y + 0.527, 0, 0.453, 0.083, 0.414);
  m.use("metal", 1).box(gild, 0, y + 0.532, 0.201, 0.087, 0.074, 0.029);
  m.use("skin").orb(skin, 0, y + 1.003, 0.008, 0.301, 0.316, 0.316);
  m.use("cloth").pole(cloth, 0, y + 0.904, 0.004, 0.338, 0.101, 0.324);
  for (const s of signs)
    m.use("skin", 2).orb(dark, s * 0.058, y + 1.022, 0.158, 0.034, 0.03, 0.027);
  if (!roman && v !== 1)
    m.use("leather", 1).orb(timber, 0, y + 0.923, 0.115, 0.233, 0.173, 0.121);
  helmet(m, v, roman, y, metal, cloth, light);
  if (light && v === 1) {
    m.use("skin").rod(
      skin,
      [-0.185, y + 0.804, 0],
      [0.106, y + 0.673, 0.018],
      0.121,
    );
    m.use("leather").pole(
      timber,
      -0.19,
      y + 0.85,
      -0.203,
      0.172,
      0.693,
      0.164,
      0.302,
    );
    for (let i = -1; i < 2; i++)
      m.use("wood", 1).rod(
        wood,
        [-0.239, y + 1.02, -0.201],
        [-0.322 + i * 0.042, y + 1.33, -0.189],
        0.029,
      );
  } else shield(m, v, roman, mounted, y, metal, cloth, light, skin);
  arms(m, v, roman, mounted, y, metal, cloth, light, skin);
  m.hinge("cape", [0, y + 0.846, -0.114]).use("cloth");
  const length = light ? 0.418 : mounted ? 0.627 : 0.576,
    angle = mounted ? 0.759 : 0.221;
  m.box(
    cloth,
    0,
    y + 0.845 - length * 0.5 * Math.cos(angle),
    -0.139 - length * 0.5 * Math.sin(angle),
    0.466,
    length,
    0.078,
    0,
    angle,
  );
  if (v % 2 === 1)
    m.use("cloth", 1).box(
      sail,
      0,
      y + 0.845 - length * 0.92 * Math.cos(angle),
      -0.175 - length * 0.92 * Math.sin(angle),
      0.456,
      0.045,
      0.077,
      0,
      angle,
    );
}
export function foundry() {
  const recipes = {};
  for (const side of ["attacker", "defender"])
    for (const rank of ["heavy", "medium", "light"])
      recipes[side + rank] = (m, v) => figure(m, side, rank, v);
  return family(recipes);
}
