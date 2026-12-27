import * as T from "../vendor/graphics.mjs";
const {
  float,
  vec3,
  vec4,
  normalView,
  positionViewDirection,
  diffuseColor,
  roughness,
  metalness,
  smoothstep,
  mix,
} = T;
import { thresholds as stops } from "./surfaces.mjs";
export { stops };
// Seven derivative-filtered crossings of an eight-value linear-light ramp.
// Scene lights already carry the provider's shadow visibility.
class PaintedLight extends T.PhongLightingModel {
  direct({ lightDirection, lightColor, reflectedLight }) {
    const n = normalView,
      lit = n.dot(lightDirection).mul(0.9).add(0.1).toVar();
    const fw = lit.fwidth().mul(0.62).clamp(0.009, 0.115).toVar();
    let band = float(0.018);
    for (const edge of stops)
      band = band.add(
        smoothstep(float(edge).sub(fw), float(edge).add(fw), lit).mul(0.145),
      );
    const pigment = diffuseColor.rgb;
    const half = lightDirection.add(positionViewDirection).normalize();
    const shine = n
      .dot(half)
      .clamp()
      .pow(mix(58, 9, roughness));
    const edge = positionViewDirection
      .dot(n)
      .clamp()
      .oneMinus()
      .pow(3)
      .mul(0.14);
    const lustre = shine
      .mul(roughness.oneMinus())
      .mul(metalness.mul(0.72).add(0.16))
      .add(edge);
    reflectedLight.directDiffuse.addAssign(
      pigment.mul(band).mul(lightColor).mul(0.355),
    );
    reflectedLight.directSpecular.addAssign(
      lightColor
        .mul(lustre)
        .mul(lit.clamp())
        .mul(mix(vec3(0.8), pigment, metalness))
        .mul(0.51),
    );
  }
  indirect(builder) {
    const { ambientOcclusion, irradiance, reflectedLight } = builder.context;
    reflectedLight.indirectDiffuse.addAssign(
      irradiance
        .mul(ambientOcclusion)
        .mul(diffuseColor.rgb)
        .mul(vec3(0.244, 0.273, 0.328)),
    );
  }
}
class Tempera extends T.MeshStandardNodeMaterial {
  static get type() {
    return "RomeTempera";
  }
  setupLightingModel() {
    return new PaintedLight();
  }
}
export const response = {
  metal: [0.35, 0.39, 0.11],
  stone: [0.88, 0.02, 0.19],
  cloth: [0.94, 0, 0.16],
  plaster: [0.95, 0.005, 0.12],
  wood: [0.76, 0.01, 0.16],
  leather: [0.6, 0.03, 0.1],
  skin: [0.69, 0, 0.045],
  paint: [0.79, 0.01, 0.13],
  foliage: [0.87, 0, 0.23],
};
// Tileable band-limited value fields baked once per quality tier. Pack slopes
// in RG, broad weathering in B and high-frequency relief in A.
export function weave(n, seed) {
  const data = new Uint8Array(n * n * 4),
    coarse = new Float32Array(n * n),
    fine = new Float32Array(n * n);
  for (let k = 4; k <= n / 3; k *= 2) {
    const grid = new Float32Array(k * k),
      m = k - 1;
    for (let i = 0; i < grid.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      grid[i] = seed / 2147483648 - 1;
    }
    const layer = k < Math.min(64, n / 4) ? coarse : fine,
      amp = k < Math.min(64, n / 4) ? 1.14 / Math.sqrt(k) : 5.8 / Math.sqrt(k);
    const coords = new Float32Array(n),
      ix = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
      const f = (i * k) / n;
      ix[i] = Math.floor(f);
      const u = f - ix[i];
      coords[i] = u * u * (3 - 2 * u);
    }
    for (let y = 0; y < n; y++) {
      const top = ix[y] * k,
        bot = ((ix[y] + 1) & m) * k;
      for (let x = 0; x < n; x++) {
        const a = ix[x],
          b = (a + 1) & m,
          u = coords[x];
        const l = grid[top + a] * (1 - u) + grid[top + b] * u,
          h = grid[bot + a] * (1 - u) + grid[bot + b] * u;
        layer[y * n + x] += (l + (h - l) * coords[y]) * amp;
      }
    }
  }
  const clamp = (v) => Math.max(0, Math.min(255, v));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        idx = 4 * i;
      data[idx] = clamp(
        128 +
          (fine[y * n + ((x - 1) & (n - 1))] -
            fine[y * n + ((x + 1) & (n - 1))]) *
            206,
      );
      data[idx + 1] = clamp(
        128 +
          (fine[((y - 1) & (n - 1)) * n + x] -
            fine[((y + 1) & (n - 1)) * n + x]) *
            206,
      );
      data[idx + 2] = clamp(128 + coarse[i] * 110);
      data[idx + 3] = clamp(128 + fine[i] * 108);
    }
  const tex = new T.DataTexture(data, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
export function inkStudio() {
  const atlas = new Map();
  function surface(d, options = {}) {
    const { props = false, hero = false, ...rest } = options;
    const n = hero ? d.metadata.heroResolution : d.textureResolution.width;
    if (!atlas.has(n)) atlas.set(n, weave(n, n + 311));
    const m = new Tempera({
      roughness: d.roughness,
      metalness: d.metalness,
      depthWrite: d.depthWrite,
      ...rest,
    });
    const flow = T.uniform(new T.Vector2());
    // Soil spans multiple meshes. A shared world anchor keeps marks connected
    // at the board boundary. Cloth and skin stay bound to each posed part.
    const st =
      d.metadata.grainAnchor === "world"
        ? T.positionWorld.xz.mul(0.228)
        : T.uv()
            .mul(T.vec2(...d.uv.scale))
            .add(flow);
    const a = T.texture(atlas.get(n), st),
      b = T.texture(atlas.get(n), st.mul(3.41).add(0.37));
    const r = props
      ? T.attribute("response", "vec3")
      : vec3(d.roughness, d.metalness, d.id === "soil" ? 0.3 : 0.15);
    // The mip chain integrates each packed octave. Attenuate the remaining
    // high-frequency normal and albedo energy at grazing and distant views.
    const footprint = st.fwidth().length().mul(n).toVar();
    const fine = smoothstep(1.75, 14, footprint).oneMinus();
    const pore = a.a.sub(0.5).mul(0.64).add(b.b.sub(0.5).mul(0.45)).mul(fine);
    const grain = a.b.sub(0.5).add(pore);
    m.colorNode = T.materialColor.rgb.mul(grain.mul(r.z).add(1));
    m.metalnessNode = r.y;
    m.roughnessNode = r.x.add(pore.mul(0.15)).clamp(0.14, 1);
    m.normalNode = T.normalMap(vec3(a.rg, 1), T.vec2(r.z.mul(0.75).mul(fine)));
    if (d.id === "sea") m.userData.flow = flow;
    return m;
  }
  return surface;
}
export function pigment(opts) {
  return new Tempera({ roughness: 0.84, ...opts });
}
// Keep the original instance transforms. The normal is transformed by the
// provider's inverse-scale correction before projection into screen pixels.
export function inkHull(mesh, pen) {
  // Only the welded normals differ. Sharing the other three streams avoids
  // duplicating UVs, paint and surface responses during a detail change.
  const source = mesh.geometry,
    geo = new T.BufferGeometry();
  const { position: p, normal, inkWidth } = source.attributes;
  const n = normal.clone();
  geo.setIndex(source.index);
  geo.setAttribute("position", p);
  geo.setAttribute("normal", n);
  geo.setAttribute("inkWidth", inkWidth);
  // A compact numeric key fits the quantized local coordinates exactly.
  // Each coordinate lies within +/-4 game units at 8192 steps per unit.
  const first = new Map(),
    weld = new Uint32Array(p.count);
  const sums = new Float32Array(n.array.length);
  for (let i = 0; i < p.count; i++) {
    const key =
      Math.round(p.getX(i) * 8192) +
      65536 *
        (Math.round(p.getY(i) * 8192) + 65536 * Math.round(p.getZ(i) * 8192));
    let offset = first.get(key);
    if (offset === undefined) {
      offset = i * 3;
      first.set(key, offset);
    }
    sums[offset] += n.getX(i);
    sums[offset + 1] += n.getY(i);
    sums[offset + 2] += n.getZ(i);
    weld[i] = offset;
  }
  for (const i of first.values()) {
    const length = Math.hypot(sums[i], sums[i + 1], sums[i + 2]) || 1;
    sums[i] /= length;
    sums[i + 1] /= length;
    sums[i + 2] /= length;
  }
  for (let i = 0; i < p.count; i++) {
    const j = weld[i];
    n.setXYZ(i, sums[j], sums[j + 1], sums[j + 2]);
  }
  const m = new T.MeshBasicNodeMaterial({
    color: 0x281c23,
    side: T.BackSide,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  const clip = T.modelViewProjection;
  const facing = T.transformNormalToView(T.normalLocal).xy;
  const direction = facing.div(facing.length().max(0.08));
  const offset = direction
    .mul(pen)
    .mul(T.attribute("inkWidth", "float"))
    .mul(2)
    .div(T.viewportSize)
    .mul(clip.w);
  m.vertexNode = vec4(clip.xy.add(offset), clip.zw);
  const line = new T.InstancedMesh(geo, m, mesh.count);
  line.instanceMatrix = mesh.instanceMatrix;
  line.count = mesh.count;
  line.renderOrder = 3;
  line.frustumCulled = false;
  line.raycast = () => {};
  return line;
}
