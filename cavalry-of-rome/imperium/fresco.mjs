// One transparent, mipmapped coat of paint on the actual Nexus relief. Roads,
// pasture and field markings share the mesh's depth and receive its shadows.
import * as T from "../vendor/graphics.mjs";
const schemes = {
  olive: ["#868934", "#d6b34e", "#597334", "#aca63c", "#d5ba77"],
  coast: ["#8aab55", "#d6c38b", "#587b59", "#bcc55b", "#e3c78c"],
  pine: ["#456c48", "#96a047", "#284b3b", "#7f9940", "#b39c67"],
  alpine: ["#879882", "#c3c9a0", "#3b6058", "#afbc88", "#c0ab85"],
  desert: ["#cb8e4b", "#ecc981", "#8c7e36", "#d7ad5d", "#dfb174"],
  ochre: ["#b0833c", "#dfb860", "#696630", "#af944a", "#d6a668"],
};
const ink = "#523923";
function path(c, points, loop = false) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  if (loop) c.closePath();
}
function stroke(c, color, width, alpha) {
  c.lineWidth = width;
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.stroke();
}
function pool(c, x, z, rx, rz, hue, weight) {
  c.save();
  c.translate(x, z);
  c.scale(rx, rz);
  const wash = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  wash.addColorStop(0, hue);
  wash.addColorStop(0.51, hue + "ac");
  wash.addColorStop(1, hue + "00");
  c.globalAlpha = weight;
  c.fillStyle = wash;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function hex(c, x, z, r = 1) {
  path(
    c,
    Array.from({ length: 6 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 3;
      return [x + Math.cos(a) * r, z + Math.sin(a) * r];
    }),
    true,
  );
}
function road(c, points, width, stone) {
  // A crumbled shoulder, wheel ruts, then the jointed central course.
  path(c, points);
  for (const [w, col, alpha] of [
    [2.1, ink, 0.13],
    [1.54, "#88663e", 0.37],
    [1.21, "#6c4c2e", 0.87],
    [1.02, "#f5d696", 0.91],
    [0.82, "#a27a49", 0.97],
    [0.68, stone, 0.93],
    [0.56, "#f0d69f", 0.73],
  ])
    stroke(c, col, w * width, alpha);
  c.lineCap = "butt";
  c.setLineDash([width * 0.085, width * 0.48]);
  stroke(c, "#715b40", width * 0.79, 0.64);
  c.setLineDash([]);
  c.lineCap = "round";
}
function fields(c, chart, colors, rnd) {
  for (const {
    xy: [x, z],
    type,
  } of chart.cells) {
    const forest = type === "wood",
      farm = type === "farm";
    if (forest || farm || type === "rock") {
      pool(
        c,
        x,
        z,
        1.18,
        1.15,
        forest ? colors[2] : farm ? "#c29446" : "#887459",
        0.88,
      );
      if (farm) {
        c.save();
        hex(c, x, z, 0.88);
        c.clip();
        c.translate(x, z);
        c.rotate(0.39);
        for (let i = -6; i <= 6; i++) {
          path(c, [
            [i * 0.13, -0.93],
            [i * 0.13, 0.93],
          ]);
          stroke(c, "#956428", 0.116, 0.67);
          stroke(c, "#f4c864", 0.076, 0.96);
        }
        c.restore();
      }
    }
    if (type === "field" && rnd() < 0.48)
      pool(c, x, z, 1.57, 1.3, colors[rnd() < 0.52 ? 0 : 3], 0.44);
  }
}
function grid(c, chart) {
  // Keep cell boundaries legible at the widest view. Fine gold stitching fades
  // in the mip chain, and the outside line always has a continuous dark edge.
  for (const {
    q,
    r,
    xy: [x, z],
  } of chart.cells) {
    hex(c, x, z, 0.998);
    stroke(c, "#433421", 0.044, 0.4);
    hex(c, x, z, 0.958);
    stroke(c, "#fff0ba", 0.018, 0.49);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const [dq, dr] = [
        [1, 0],
        [1, -1],
        [0, -1],
        [-1, 0],
        [-1, 1],
        [0, 1],
      ][i];
      if (
        Math.max(
          Math.abs(q + dq),
          Math.abs(r + dr),
          Math.abs(q + dq + r + dr),
        ) <= 4
      )
        continue;
      const u = Math.cos(a),
        v = Math.sin(a);
      path(
        c,
        [[-0.5], [0.5]].map(([k]) => [
          x + 0.866 * u + k * v,
          z + 0.866 * v - k * u,
        ]),
      );
      stroke(c, "#543821", 0.095, 0.88);
      stroke(c, "#f5d888", 0.047, 0.98);
    }
  }
}
function paint(g, placements, resolution) {
  const c = document.createElement("canvas");
  c.width = c.height = resolution;
  const ctx = c.getContext("2d", { willReadFrequently: true }),
    { chart, biome, battle } = g,
    colors = schemes[biome];
  let seed = chart.seed * 371 + 1715;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  ctx.scale(resolution / 34, resolution / 29);
  ctx.translate(17, 14.5);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const winter = g.seed === 3;
  // Broken swathes of colour over the painted soil. No screen-space noise.
  for (let i = 0; i < 390; i++) {
    const x = rand() * 28 - 14,
      z = rand() * 23 - 11.5;
    pool(
      ctx,
      x,
      z,
      0.32 + rand() * 1.57,
      0.15 + rand() * 0.83,
      winter && rand() < 0.55 ? "#eef2ed" : colors[i % 4],
      0.14 + rand() * 0.3,
    );
  }
  if (battle) fields(ctx, chart, colors, rand);
  for (const p of placements) {
    if (p.model === "ship") continue;
    const b = /^(oak|cypress|pine|rock)$/.test(p.model);
    if (!b && p.model !== "bridge") {
      const w = p.scale * (p.model === "field" ? 1 : 1.47);
      pool(ctx, p.x, p.z, w, w * 0.87, colors[4], 0.82);
    }
    if (b) pool(ctx, p.x, p.z, p.scale * 0.94, p.scale * 0.78, colors[2], 0.75);
  }
  for (const p of chart.routes) road(ctx, p, battle ? 0.54 : 0.166, colors[4]);
  if (chart.channel.length) {
    const channel = chart.channel.map(([x, z]) => [x, z]);
    path(ctx, channel);
    stroke(ctx, "#457756", 2.39, 0.41);
    stroke(ctx, "#675140", 1.87, 0.62);
    stroke(ctx, "#dec690", 1.69, 0.96);
    stroke(ctx, "#286d6d", 1.4, 1);
  }
  // Directional broken grass strokes, gravel and flecks of blossom.
  for (let i = 0; i < 11800; i++) {
    const x = rand() * 25 - 12.5,
      z = rand() * 18 - 9,
      len = 0.026 + rand() * 0.093;
    const dir = Math.sin(x * 0.67 - z * 0.41) * 0.94;
    ctx.globalAlpha = 0.27 + rand() * 0.41;
    ctx.fillStyle =
      i % 6 === 0 ? "#fff1c4" : i % 3 === 0 ? colors[2] : colors[i % 4];
    ctx.beginPath();
    ctx.ellipse(x, z, len, 0.014 + rand() * 0.018, dir, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of placements) {
    if (p.model === "ship" || p.model === "bridge") continue;
    const r = p.scale * (/^(pine|oak|cypress|rock)$/.test(p.model) ? 0.55 : 1);
    pool(ctx, p.x, p.z, r, r * 0.86, "#3e2b24", 0.75);
  }
  if (battle) grid(ctx, chart);
  return c;
}
export function inlay(material, g, placements, resolution = 2048) {
  const atlas = new T.CanvasTexture(paint(g, placements, resolution));
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  atlas.flipY = false;
  atlas.generateMipmaps = true;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  const pos = T.positionWorld.xz.div(T.vec2(34, 29)).add(0.5);
  const coat = T.texture(atlas, pos);
  // Preserve the ink shader's world-anchored grain under the pigment.
  // TSL applies vertex colours after colorNode. Apply soil tint explicitly
  // here instead, so a white limestone road stays white over dark woodland.
  material.vertexColors = false;
  const turf = material.colorNode.mul(T.attribute("color", "vec3"));
  material.colorNode = T.mix(turf, coat.rgb, coat.a.mul(0.83));
  material.addEventListener("dispose", () => atlas.dispose());
  return material;
}

// A continuous ribbon sits inside the painted bed. Shallow edges and the
// independent glints travel along the current, including beneath bridge decks.
export function watercourse(parent, chart, surface, descriptor) {
  if (!chart.channel.length) return null;
  const pos = [],
    uv = [],
    idx = [],
    tints = [];
  for (const [i, [x, z, w]] of chart.channel.entries()) {
    for (let j = 0; j <= 8; j++) {
      const k = j / 4 - 1;
      pos.push(x, 0.065, z + w * k);
      uv.push(x * 0.108, (k + 1) * 0.06);
      const c = new T.Color(
        Math.abs(k) === 1
          ? "#d6e2b3"
          : Math.abs(k) > 0.65
            ? "#3ebcb3"
            : "#186288",
      );
      tints.push(c.r, c.g, c.b);
      if (i > 0 && j > 0) {
        const a = i * 9 + j;
        idx.push(a - 10, a - 9, a - 1, a - 1, a - 9, a);
      }
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, list, n] of [
    ["position", pos, 3],
    ["color", tints, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(list, n));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = surface(descriptor, { vertexColors: true });
  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return (seconds) => mat.userData.flow.value.set(-(seconds * 0.035) % 1, 0);
}

// Coast colour follows the actual depth below the moving sea. Sample the
// existing relief once. Use the same water normals and flow as the open sea.
export function soundings(material, g, geometry) {
  const n = g.segments + 1;
  const data = new Uint8Array(n * n * 4);
  const heights = geometry.attributes.position;
  for (let i = 0; i < heights.count; i++) {
    data[4 * i] = Math.max(
      0,
      Math.min(255, Math.round((heights.getY(i) + 1) * 210)),
    );
    data[4 * i + 3] = 255;
  }
  const floor = new T.DataTexture(data, n, n);
  floor.magFilter = floor.minFilter = T.LinearFilter;
  floor.needsUpdate = true;
  const coord = T.positionWorld.xz
    .div(T.vec2(34, 29))
    .mul((n - 1) / n)
    .add(0.5);
  const h = T.texture(floor, coord)
    .r.mul(255 / 210)
    .sub(1);
  const flow = material.userData.flow;
  const wave = T.positionWorld.x
    .mul(19)
    .add(T.positionWorld.z.mul(13))
    .add(flow.x.mul(137))
    .sin();
  const chop = T.positionWorld.z
    .mul(31)
    .sub(T.positionWorld.x.mul(5))
    .add(flow.y.mul(211))
    .sin();
  const d = T.positionWorld.y.sub(h).add(wave.mul(0.022)).add(chop.mul(0.013));
  const reef = T.smoothstep(0.04, 0.85, d).oneMinus();
  const fade = d.fwidth().mul(0.73).clamp(0.012, 0.1);
  const edge = T.smoothstep(
    T.float(0.059).sub(fade),
    T.float(0.064).add(fade),
    d,
  ).oneMinus();
  const wash = T.smoothstep(0.012, fade.add(0.061), d.sub(0.16).abs())
    .oneMinus()
    .mul(chop.add(1).mul(0.17));
  material.vertexColors = false;
  const blue = T.mix(
    material.colorNode.mul(T.attribute("color", "vec3")),
    T.vec3(0.087, 0.59, 0.515),
    reef.mul(0.79),
  );
  material.colorNode = T.mix(
    blue,
    T.vec3(0.815, 0.922, 0.672),
    edge.add(wash).clamp(),
  );
  material.addEventListener("dispose", () => floor.dispose());
  return material;
}
