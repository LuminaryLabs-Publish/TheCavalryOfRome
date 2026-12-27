// A single mesh of tapered blades, flowering stalks and reeds. Only the tips
// respond to passing gusts. Root vertices stay on the sampled ground.
import * as T from "../vendor/graphics.mjs";
import { pigment } from "./ink.mjs";

export function meadow(parent, clumps, biome, seed) {
  const v = [],
    tint = [],
    weights = [];
  let state = seed + 912;
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const dry = ["desert", "ochre"].includes(biome);
  const pale = biome === "alpine";
  const lo = new T.Color(dry ? "#735631" : pale ? "#385146" : "#4b6229");
  const hi = new T.Color(dry ? "#f8ca69" : pale ? "#adc799" : "#bdc747");
  const poppy = new T.Color(pale ? "#e1eced" : dry ? "#fff0c4" : "#e13c21");
  const wheat = new T.Color("#ffe68e");
  const leaf = lo.clone();
  function vert(x, y, z, color, w) {
    v.push(x, y, z);
    tint.push(color.r, color.g, color.b);
    weights.push(w);
  }
  for (const [x, y, z, size, kind] of clumps) {
    const reed = kind === 1,
      bloom = kind === 2;
    for (let i = 0; i < 7; i++) {
      const a = rand() * 6.283,
        co = Math.cos(a),
        si = Math.sin(a);
      const h = size * (0.57 + 0.55 * rand()) * (reed ? 1.85 : 1);
      const r = size * (0.07 + 0.38 * rand()),
        w = size * (reed ? 0.082 : 0.144);
      const u = x + co * r,
        q = z + si * r;
      const tipX = u + co * h * (reed ? 0.21 : 0.52),
        tipZ = q + si * h * 0.38;
      leaf.copy(lo).lerp(hi, 0.53 + rand() * 0.47);
      vert(u - si * w, y - 0.015, q + co * w, lo, 0);
      vert(u + si * w, y - 0.015, q - co * w, lo, 0);
      vert(tipX, y + h, tipZ, leaf, h);
      if (bloom && i < 3) {
        const c = i === 1 ? wheat : poppy;
        const b = w * 1.42;
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          vert(tipX, y + h - b * 0.36, tipZ, c, h);
          vert(
            tipX + Math.cos(a) * b,
            y + h + b * 0.46,
            tipZ + Math.sin(a) * b,
            c,
            h,
          );
          vert(
            tipX - Math.sin(a) * b,
            y + h + b * 0.72,
            tipZ + Math.cos(a) * b,
            c,
            h,
          );
        }
      }
    }
  }
  if (!v.length) return;
  const geo = new T.BufferGeometry();
  for (const [name, values, stride] of [
    ["position", v, 3],
    ["color", tint, 3],
    ["tip", weights, 1],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(values, stride));
  geo.computeVertexNormals();
  const m = pigment({ vertexColors: true, side: T.DoubleSide });
  const time = T.uniform(0);
  const gust = T.positionLocal.x
    .mul(0.9)
    .add(T.positionLocal.z.mul(2.7))
    .sub(time)
    .sin();
  const bend = gust.mul(0.19).add(0.115).mul(T.attribute("tip", "float"));
  m.positionNode = T.positionLocal.add(T.vec3(bend, 0, bend.mul(0.23)));
  const mesh = new T.Mesh(geo, m);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return (seconds, limited) => {
    mesh.visible = !limited;
    time.value = (seconds * 2.33) % (2 * Math.PI);
  };
}
