import * as T from "../vendor/graphics.mjs";
import { height } from "./atelier.mjs";
const clamp = (x) => Math.min(1, Math.max(0, x));
function sculpt(geometry, fn) {
  const p = geometry.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const [y, col] = fn(p.getX(i), p.getY(i), p.getZ(i));
    p.setY(i, y);
    colors.push(col.r, col.g, col.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
const plane = (s, n) => new T.PlaneGeometry(s, s, n, n).rotateX(-Math.PI / 2);
export function panorama(parent, g, rig, paint, placements) {
  const dry = g.biome === "desert" || g.biome === "ochre",
    snow = g.biome === "alpine",
    cold = rig.fog > 0.01 && !dry;
  const sky = new T.Mesh(
    sculpt(new T.SphereGeometry(77, 48, 36), (x, y, z) => {
      const haze = new T.Color(cold ? "#ffefe0" : "#ffd397").lerp(
        new T.Color(cold ? "#637487" : "#468bac"),
        clamp(y / 34) ** 0.73,
      );
      const glow = Math.exp(
        -((x - 18) ** 2 + (y - 11) ** 2 + (z + 73) ** 2) / 193,
      );
      return [y, haze.lerp(new T.Color("#fff5ce").multiplyScalar(2.2), glow)];
    }),
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  sky.renderOrder = -2;
  parent.add(sky);
  const taper = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const range = (x, z) => {
    const a = Math.atan2(z, x),
      s = g.seed,
      rad = Math.hypot(x, z);
    const d =
      rad +
      Math.sin(a * 7 + s) * 1.3 +
      Math.sin(4 * a + 1) * 2 +
      0.66 * Math.sin(x + z);
    const fold =
      Math.sin(0.32 * x + s) * Math.cos(z * 0.26) * 0.71 +
      0.34 * Math.cos(0.67 * z - 0.32 * x + s) +
      (snow ? 0.28 : 0.06) * Math.sin(1.28 * x - 0.57 * z);
    const far = taper((d - 21) / 14),
      crest = Math.sin(14 * a + s) + 0.66 * Math.sin(23 * a + s);
    let y =
      (1.55 + fold + crest * 0.54) * taper((d - 12) * 0.42) +
      far * (5 + crest * (snow ? 1.56 : 0.95) + fold * (snow ? 2.75 : 1.62)) -
      0.34;
    if (g.battle) {
      const edge = clamp(
        (Math.max(Math.abs(x) / 17, Math.abs(z) / 14.5) - 0.77) * 3.5,
      );
      y = Math.max(y, 3.12 + fold * 1.5 + crest * 0.67) - 6 * (1 - edge);
    }
    return y;
  };
  const col = g.palette.map((c) => new T.Color(c));
  const ridge = new T.Mesh(
    sculpt(plane(106, 192), (x, _, z) => {
      const y = range(x, z),
        c = col[0]
          .clone()
          .lerp(col[1], clamp(0.49 + Math.sin(x + z) * 0.42))
          .lerp(col[2], clamp(y * 0.39 - 0.42));
      return [
        y,
        c.lerp(new T.Color("#d5e1dc"), clamp((y - (snow ? 1.68 : 5.6)) * 0.62)),
      ];
    }),
    paint(rig.materials.soil, { vertexColors: true }),
  );
  parent.add(ridge);
  // Continue the battle escarpment below the playable border. Sample the
  // same relief on each boundary so low angles never expose a vertical wall.
  if (g.battle) {
    const p = plane(34, 72),
      v = p.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        z = (v.getZ(i) * 29) / 34;
      v.setXYZ(
        i,
        x * (Math.abs(x) > 15 ? 1 + (Math.abs(x) - 15) * 0.26 : 1),
        0,
        z * (Math.abs(z) > 12 ? 1 + (Math.abs(z) - 12) * 0.23 : 1),
      );
    }
    sculpt(p, (x, _, z) => {
      const a = clamp(
        (Math.max(Math.abs(x) / 17, Math.abs(z) / 14.5) - 0.82) * 5.6,
      );
      return [height(g, x, z) - 0.18 - 3.1 * (1 - a), col[2]];
    });
    parent.add(
      new T.Mesh(p, paint(rig.materials.soil, { vertexColors: true })),
    );
  }
  for (let j = 0; j < 60; j++) {
    const a = j * 2.4 + g.seed,
      r = (g.battle ? 21 : 15.5) + 4.1 * Math.sin(j * 14.42) ** 2,
      x = r * Math.cos(a),
      z = r * Math.sin(a),
      y = range(x, z);
    if (y > 0.18)
      placements.push({
        x,
        y: y - 0.11,
        z,
        scale: j % 9 === 0 ? 0.72 : 0.52,
        model:
          j % 9 === 0 ? "watch" : j % 5 === 0 ? "villa" : dry ? "rock" : "pine",
        tier: 0,
        yaw: a,
      });
  }
  const clouds = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: cold ? "#c8d2d4" : "#fff3d7",
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
    76,
  );
  const pos = new T.Object3D();
  for (let i = 0; i < 76; i++) {
    const a = i * 0.052 + 2.4;
    pos.position.set(
      32 * Math.cos(a),
      6.8 + Math.sin(a * 11) + Math.sin(i * 4.42) * 0.79,
      32 * Math.sin(a),
    );
    pos.scale.set(2.7 + 1.7 * Math.cos(i), 0.41 + 0.25 * Math.cos(3 * i), 2.7);
    pos.updateMatrix();
    clouds.setMatrixAt(i, pos.matrix);
  }
  parent.add(clouds);
  return clouds;
}
// A ridge above the live theater, with the same cavalry, equipment, cloth
// and warm limestone used on the battlefield.
export function overlook(group, rig, paint, finale, roster) {
  const y = 3.56,
    z = 10.2;
  const turf = sculpt(plane(12, 96), (x, _, z) => {
    const d = Math.hypot(0.7 * x, z);
    const noise = Math.sin(x * 2.5 + z * 7) * Math.cos(z * 4.23 - x * 7);
    return [
      y + Math.min(0, (finale ? 4.55 : 1.68) - d) * 1.14 + noise * 0.012,
      new T.Color("#997643").lerp(new T.Color("#d7b05d"), 0.55 + 0.37 * noise),
    ];
  });
  const base = new T.Mesh(
    turf,
    paint(rig.materials.soil, { vertexColors: true }),
  );
  base.position.z = z;
  base.receiveShadow = true;
  group.add(base);
  const result = [
    ["attackerheavy", 0.16, 0.13, 1.03, -0.88, 1],
    ["rome", 1.09, -0.32, 1.49, -0.27, 0],
    ["attackermedium", -1, -0.61, 0.81, -0.45, 1],
    ["attackerlight", -1.69, -0.83, 0.75, -0.54, 0],
    ["cypress", 2.46, -0.91, 1.13, -0.54, 0],
    ["rock", 1.44, 0.54, 0.55, 0.12, 2],
    ["rock", -1.24, 0.44, 0.36, 0.25, 0],
    ["rock", -0.69, 0.83, 0.22, 0.2, 2],
  ];
  if (finale) {
    result.splice(2, 3);
    result.push(["city", -0.44, -2.69, 1.65, 0, 0]);
    for (const [i, u] of roster.entries())
      result.push([
        "attacker" + u.type,
        i % 2 ? 1.58 + i * 0.185 : -0.99 - i * 0.185,
        -0.07 - (i % 4) * 0.21,
        0.56,
        0,
        i % 4,
      ]);
  }
  if (!finale)
    result.push(
      ["pine", -1.88, -1.54, 1.33, 0.6, 1],
      ["oak", -2.53, -1.17, 1.17, 0.3, 0],
      ["cypress", -1.21, -1.84, 1.07, 0.7, 1],
      ["oak", 2.04, -1.5, 1.24, -0.4, 1],
      ["pine", 1.44, -2.06, 1.05, 0.75, 0],
      ["oak", -0.52, -2.27, 0.84, 0.86, 2],
    );
  return result.map(([model, x, dz, scale, yaw, variant]) => ({
    model,
    x,
    z: z + dz,
    y:
      y -
      0.014 +
      Math.min(0, (finale ? 4.55 : 1.68) - Math.hypot(0.7 * x, dz)) * 1.14,
    scale,
    yaw,
    variant,
  }));
}
export function frameCamera(camera, aspect, sec, finale) {
  camera.aspect = aspect;
  camera.fov = finale ? 44 : 41.5;
  const swing = 0.38 * Math.sin(sec * 0.28);
  const shift = aspect > 1.13 ? (finale ? -0.867 : -0.69) * aspect : 0;
  const r = finale ? 5.82 : 4.6;
  camera.position.set(
    shift + swing,
    5.57 + 0.13 * Math.sin(sec * 0.2),
    10.2 + r + 0.2 * Math.cos(sec * 0.28),
  );
  camera.lookAt(shift, 4.84, 10.2);
  camera.updateProjectionMatrix();
}
