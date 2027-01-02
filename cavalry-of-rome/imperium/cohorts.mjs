import * as T from "../vendor/graphics.mjs";
import { animateFormation } from "./battalions.mjs";
import { point } from "./war.mjs";

// Build one colored silhouette per kit. Faces use baked directional tints so a
// shield wall needs a single instanced draw and no per-soldier material.
export function miniature() {
  const pos = [],
    rgb = [];
  const transform = new T.Object3D(),
    p = new T.Vector3(),
    normal = new T.Vector3();
  const light = new T.Vector3(-0.43, 0.84, 0.34).normalize();
  function shape(source, x, y, z, w, h, d, tint, tilt = 0, turn = 0, lean = 0) {
    const color = new T.Color(tint),
      a = source.attributes.position,
      n = source.attributes.normal;
    transform.position.set(x, y, z);
    transform.rotation.set(tilt, turn, lean);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    for (let k = 0; k < (source.index?.count ?? a.count); k++) {
      const i = source.index?.getX(k) ?? k;
      p.fromBufferAttribute(a, i).applyMatrix4(transform.matrix);
      normal.fromBufferAttribute(n, i).applyQuaternion(transform.quaternion);
      const lit =
        0.62 + 0.53 * Math.max(0, normal.dot(light)) + 0.13 * normal.y;
      pos.push(p.x, p.y, p.z);
      rgb.push(color.r * lit, color.g * lit, color.b * lit);
    }
    source.dispose();
  }
  return {
    box: (...args) => shape(new T.BoxGeometry(), ...args),
    taper: (ratio, ...args) =>
      shape(new T.CylinderGeometry(0.5 * ratio, 0.5, 1, 5, 1, false), ...args),
    gem: (...args) => shape(new T.IcosahedronGeometry(0.5, 0), ...args),
    finish() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      g.computeBoundingSphere();
      return g;
    },
  };
}
export function cluster(group, geometry, count) {
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true }),
    count,
  );
  group.add(mesh);
  return mesh;
}
function kit(type, roman, cloth, far) {
  const m = miniature(),
    { taper, box, gem } = m;
  const cloak = roman ? 0xc83422 : cloth,
    helmet = roman ? 0xffcf76 : 0xe1dfc9;
  const horse = type === "heavy",
    scout = type === "light",
    iron = 0x5d6263;
  const y = horse ? 0.47 : 0;
  if (horse) {
    const bay = roman ? 0x8e5033 : 0x604334;
    box(0, 0.55, 0, 0.36, 0.39, 0.92, bay);
    box(0, 0.8, 0.38, 0.28, 0.67, 0.29, bay, 0.4);
    box(0, 1, 0.61, 0.24, 0.25, 0.48, bay, 0.36);
    if (!far) box(0, 0.47, -0.54, 0.11, 0.52, 0.1, 0x392520, -0.36);
    for (const v of [-1, 1])
      for (const z of [-0.31, 0.31])
        box(v * 0.123, 0.22, z, 0.08, 0.46, 0.09, 0x452e23, v * 0.18);
  } else
    for (const i of [-1, 1])
      box(i * 0.105, 0.174, 0, 0.115, 0.35, 0.15, 0x533726, i * 0.18);
  taper(0.75, 0, y + 0.36, 0, 0.46, 0.24, 0.37, cloak);
  box(0, y + 0.57, 0, 0.376, 0.39, 0.265, scout ? 0x9f6437 : iron);
  box(0, y + 0.56, -0.16, 0.37, 0.46, 0.09, cloak, 0.19);
  box(0, y + 0.8, 0, 0.24, 0.22, 0.23, 0xc98c58);
  taper(0.62, 0, y + 0.94, 0, 0.35, 0.21, 0.34, helmet);
  if (!far) box(0, y + 1.06, -0.025, 0.072, 0.145, 0.31, cloak, 0.12);
  if (!scout) {
    box(-0.14, y + 0.54, 0.212, 0.434, 0.604, 0.081, helmet, -0.09);
    box(-0.14, y + 0.54, 0.258, 0.375, 0.55, 0.03, cloak, -0.09);
    if (!far) gem(-0.14, y + 0.54, 0.292, 0.16, 0.16, 0.082, 0xffcc56);
  }
  box(
    0.221,
    y + 0.84,
    0.22,
    0.035,
    scout ? 1.01 : 1.57,
    0.036,
    0x654129,
    horse ? 0.6 : 0.19,
  );
  if (!far)
    taper(
      0,
      0.221,
      y + (horse ? 1.54 : scout ? 1.4 : 1.68),
      horse ? 0.7 : scout ? 0.33 : 0.38,
      0.095,
      0.223,
      0.09,
      0xffedc0,
      horse ? 0.6 : 0.19,
    );
  return m.finish();
}

// The board has one authority per formation. Each cohort follows the exact
// same timed trajectory as its named officer, including charges and routs.
export function ranksOnField(group, b, clips, ground, profile, limited) {
  const blocks = [],
    dummy = new T.Object3D();
  for (const u of b.units) {
    const actions = clips.get(u.id) ?? [],
      gone = actions.find((v) => v.kind === "rout");
    if ((u.status !== "ready" || !u.strength) && !gone) continue;
    const [x, z] = point(u),
      roman = u.side === "attacker",
      mounted = u.type === "heavy";
    const cols = mounted ? 7 : 9,
      rows = mounted ? 4 : 6;
    const quantity = Math.max(
      1,
      Math.ceil(rows * cols * (gone ? 1 : u.strength / u.maxStrength)),
    );
    const mesh = cluster(
      group,
      kit(u.type, roman, profile?.cloth ?? 0x3f83af, limited),
      quantity,
    );
    const root = new T.Object3D(),
      a = {
        x,
        z,
        y: ground(x, z),
        scale: 1,
        yaw: roman ? Math.PI : 0,
        walkHeight: ground,
        actions,
        retired: gone ? gone.at + gone.ms : 0,
      };
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const pose = { a, root, phase: 0, joints: new Map() };
    const slots = [];
    for (let k = 0; k < quantity; k++) {
      const col = (k % cols) - (cols - 1) / 2,
        row = Math.floor(k / cols);
      const wedge = roman && b.posture === 1 && mounted;
      slots.push([
        (col * 1.29) / cols,
        (row - (rows - 1) / 2) * (mounted ? 0.236 : 0.175) +
          (wedge ? 0.19 - 0.126 * Math.abs(col) : 0),
        k * 0.68,
      ]);
    }
    blocks.push({ pose, mesh, slots, size: mounted ? 0.18 : 0.191 });
  }
  function update(now) {
    for (const { pose, mesh, slots, size } of blocks) {
      animateFormation(pose, now);
      const { root, speed, strike } = pose,
        theta = root.rotation.y,
        c = Math.cos(theta),
        s = Math.sin(theta);
      mesh.visible = root.scale.x > 0.02;
      if (!mesh.visible) continue;
      let j = 0;
      for (const [a, v, t] of slots) {
        // Keep the center clear for the existing articulated command models.
        if (Math.abs(a) < 0.29 && Math.abs(v) < 0.26) continue;
        const x = root.position.x + a * c + v * s,
          z = root.position.z + v * c - a * s;
        const gait = Math.sin(now * 0.021 + t);
        dummy.position.set(
          x,
          ground(x, z) + 0.006 + Math.abs(gait) * speed * 0.034,
          z,
        );
        dummy.rotation.set(
          strike * 0.18,
          theta + 0.043 * Math.sin(t),
          gait * 0.07 * speed,
          "YXZ",
        );
        dummy.scale.setScalar(size * root.scale.x * (1 + 0.045 * Math.cos(t)));
        dummy.updateMatrix();
        mesh.setMatrixAt(j++, dummy.matrix);
      }
      mesh.count = j;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { update, count: () => blocks.reduce((n, v) => n + v.mesh.count, 0) };
}

export function column(group, army, path, height, limited) {
  const dummy = new T.Object3D(),
    start = performance.now();
  const bodies = army.map((u, row) => {
    const cols = limited ? 3 : 5,
      lines = u.type === "heavy" ? 5 : 8;
    const mesh = cluster(group, kit(u.type, true, 0, true), lines * cols);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return { mesh, cols, lines, row };
  });
  return (p, now) => {
    const n = path.length - 1;
    for (const { mesh, cols, lines, row } of bodies) {
      for (let line = 0; line < lines; line++) {
        const delay = (row + line / lines) / army.length;
        const k = Math.min(
          n - 0.0001,
          Math.max(0, (p * 0.78 + 0.22 * (1 - delay)) * n),
        );
        const j = Math.floor(k),
          f = k - j,
          [x, z] = path[j],
          [x1, z1] = path[j + 1];
        const a = Math.atan2(x1 - x, z1 - z);
        for (let side = 0; side < cols; side++) {
          const off = (side - (cols - 1) / 2) * 0.102;
          const X = x + (x1 - x) * f + Math.cos(a) * off,
            Z = z + (z1 - z) * f - Math.sin(a) * off;
          dummy.position.set(
            X,
            height(X, Z) +
              0.008 +
              0.009 * Math.abs(Math.sin((now - start) * 0.016 + side + line)),
            Z,
          );
          dummy.rotation.set(0, a, 0);
          dummy.scale.setScalar(0.124);
          dummy.updateMatrix();
          mesh.setMatrixAt(line * cols + side, dummy.matrix);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// The gate stands off the last playable row. Siege orders change its silhouette
// without creating a new collision surface or concealing a legal destination.
export function bastion(group, b, ground, profile) {
  const m = miniature(),
    { box, taper, gem } = m,
    plan = b.investment?.plan,
    stone = 0xb39570;
  const broken = plan === "breach";
  for (let j = -7; j <= 7; j++) {
    const x = j * 0.78,
      z = -6.94 - 0.23 * Math.abs(j / 7),
      y = ground(x, z);
    if (!Number.isFinite(y)) continue;
    if (!j) {
      if (broken) {
        for (let k = -2; k <= 2; k++)
          gem(k * 0.19, y + 0.08, z, 0.32, 0.25, 0.34, stone);
      } else {
        box(0, y + 0.43, z, 0.86, 0.95, 0.31, 0x653c22);
        box(0, y + 0.94, z, 1.04, 0.16, 0.5, stone);
        if (plan === "parley")
          box(0, y + 0.76, z + 0.2, 0.39, 0.53, 0.06, 0xf4efcd);
      }
      continue;
    }
    const turret = Math.abs(j) === 1 || Math.abs(j) === 6,
      h = turret ? 1.26 : 0.57;
    box(x, y + h / 2 - 0.13, z, 0.79, h + 0.26, turret ? 0.84 : 0.37, stone);
    box(x, y + h, z, 0.81, 0.098, turret ? 0.88 : 0.42, 0x916c46);
    for (const v of [-1, 1])
      box(
        x + v * 0.175,
        y + h + 0.096,
        z,
        turret ? 0.15 : 0.19,
        0.22,
        turret ? 0.72 : 0.32,
        stone,
      );
    if (turret) {
      box(x, y + 0.74, z + 0.43, 0.09, 0.29, 0.04, 0x432e22);
      if (plan === "blockade")
        taper(0, x, y + h + 0.33, z, 0.33, 0.66, 0.34, 0xef7e20);
      else {
        box(x, y + h + 0.43, z, 0.036, 0.93, 0.05, 0x573a24);
        box(
          x + 0.13,
          y + h + 0.71,
          z,
          0.31,
          0.29,
          0.055,
          profile?.cloth ?? 0x355b72,
        );
      }
    }
  }
  const mesh = cluster(group, m.finish(), 1);
  mesh.setMatrixAt(0, new T.Matrix4());
}
// Rear lines are beyond the playable grid. Culling happens per cluster and
// distant ranks are thinned uniformly rather than removing one whole flank.
export function reserves(group, b, ground, profile, low) {
  let count = 0;
  for (const side of [-1, 1]) {
    for (let part = -1; part <= 1; part++) {
      const u = b.units.find(
        (u) =>
          u.side === (side > 0 ? "attacker" : "defender") &&
          u.type === (part ? "heavy" : "medium"),
      );
      const mounted = u?.type === "heavy";
      const cols = low ? 11 : 18,
        rows = low ? 4 : 8;
      const mesh = cluster(
        group,
        kit(
          mounted ? "heavy" : "medium",
          side > 0,
          profile?.cloth ?? 0x3b789a,
          true,
        ),
        cols * rows,
      );
      const dummy = new T.Object3D();
      let n = 0;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x = part * 3.2 + (i - (cols - 1) * 0.5) * (low ? 0.22 : 0.152),
            z =
              side * (7.46 + j * (low ? 0.34 : 0.206) + 0.22 * Math.abs(part));
          const y = ground(x, z);
          if (!Number.isFinite(y) || Math.abs(ground(x, z + 0.1) - y) > 0.14)
            continue;
          dummy.position.set(x, y + 0.012, z);
          dummy.scale.setScalar(mounted ? 0.137 : 0.155);
          dummy.rotation.set(0, side > 0 ? Math.PI : 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(n++, dummy.matrix);
        }
      mesh.count = n;
      mesh.computeBoundingSphere();
      count += n;
    }
  }
  return count;
}
