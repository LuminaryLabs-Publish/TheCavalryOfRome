import { sculptedGroup } from "./sculpt.mjs";
import { bindSoldier } from "./formation-rig.mjs";
import * as T from "../vendor/graphics.mjs";
import { instanceGeometry } from "../vendor/runtime.mjs";
import { inkHull, response } from "./ink.mjs";
import { variantId, variantCount } from "./model-craft.mjs";
const distant = {
  ball: () => new T.SphereGeometry(0.5, 5, 3),
  pole: () => new T.CylinderGeometry(0.5, 0.5, 1, 5),
  taper: () => new T.CylinderGeometry(0.335, 0.5, 1, 6),
  spire: () => new T.ConeGeometry(0.5, 1, 5),
};
const shapes = {
  box: () => new T.BoxGeometry(),
  pole: () => new T.CylinderGeometry(0.5, 0.5, 1, 7),
  taper: () => new T.CylinderGeometry(0.335, 0.5, 1, 9),
  stone: () => new T.IcosahedronGeometry(0.5, 0),
  spire: () => new T.ConeGeometry(0.5, 1, 7),
  ball: () => new T.SphereGeometry(0.5, 8, 5),
  gable: () => {
    const shape = new T.Shape();
    shape.moveTo(-0.5, -0.5);
    shape.lineTo(0.5, -0.5);
    shape.lineTo(0, 0.5);
    shape.closePath();
    return new T.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: false,
    }).translate(0, 0, -0.5);
  },
};
function seedOf(key) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}
export function identity(a, region) {
  const seed = seedOf(region + "/" + a.model + "/" + (a.key ?? [a.x, a.z]));
  return {
    id: variantId(a.model, a.variant ?? seed % variantCount(a.model)),
    phase: (seed % 314) / 50,
  };
}
// One transform per joint. All submeshes and the matching silhouette share it.
function pose(j, time, s) {
  const {
    name,
    pivot: [px, py, pz],
    local,
  } = j;
  const breeze = Math.sin(time * 2.43 + s.phase);
  let pitch = 0,
    yaw = 0,
    roll = 0;
  switch (name) {
    case "flag":
      yaw = breeze * 0.22 + Math.sin(time * 4.2 + s.phase) * 0.068;
      pitch = 0.095 * breeze;
      break;
    case "crop":
      roll = 0.087 * Math.sin(time * 3.1 + s.phase + px * 3);
      break;
    case "leaves":
      roll = 0.037 * breeze;
      break;
    case "sail":
      pitch = 0.093 * breeze;
      break;
    case "oarL":
    case "oarR":
      yaw = 0.29 * breeze;
      pitch =
        (name === "oarL" ? -1 : 1) * Math.cos(time * 2.43 + s.phase) * 0.16;
      break;
  }
  j.angles.set(pitch, yaw, roll);
  local.makeRotationFromEuler(j.angles);
  const e = local.elements;
  e[12] = px - (e[0] * px + e[4] * py + e[8] * pz);
  e[13] = py - (e[1] * px + e[5] * py + e[9] * pz);
  e[14] = pz - (e[2] * px + e[6] * py + e[10] * pz);
  if (!s.sculpted) local.premultiply(s.root.matrix);
}
const lengths = new WeakMap();
function patrolLength(path) {
  if (!lengths.has(path)) {
    let length = 0;
    for (let i = 1; i < path.length; i++)
      length += Math.hypot(
        path[i][0] - path[i - 1][0],
        path[i].at(-1) - path[i - 1].at(-1),
      );
    lengths.set(path, length);
  }
  return lengths.get(path);
}
const smooth = (x) => x * x * (3 - 2 * x);
export function animateFormation(s, now) {
  const { a, root } = s,
    time = now * 0.001;
  root.position.set(a.x, a.y, a.z);
  root.rotation.set(0, a.yaw ?? 0, 0);
  root.scale.setScalar(a.scale);
  s.speed = s.strike = s.hit = s.rally = s.windup = s.brace = s.travel = 0;
  if(a.ride){
    s.speed=a.ride.speed;
    s.travel=a.ride.travel/a.scale;
  }
  if (a.route) {
    const phase = time * 0.38 + s.phase,
      t = 0.5 - 0.5 * Math.cos(phase);
    const k = t * (a.route.length - 1),
      i = Math.min(a.route.length - 2, Math.floor(k)),
      f = k - i;
    const [x, y, z] = a.route[i],
      [X, Y, Z] = a.route[i + 1];
    root.position.set(x + f * (X - x), y + f * (Y - y), z + f * (Z - z));
    root.rotation.y =
      Math.atan2(X - x, Z - z) +
      Math.PI * (0.5 - 0.5 * Math.tanh(8 * Math.sin(phase)));
    s.speed = Math.min(1, Math.abs(Math.sin(phase)) * 2.8);
    // Distance along the outward and homeward patrol, continuous at turns.
    s.travel =
      ((Math.sin(phase) >= 0 ? t : 2 - t) * patrolLength(a.route)) / a.scale;
  }
  if (a.model === "ship") {
    root.position.y += Math.sin(time * 2.1 + s.phase) * 0.023;
    root.rotation.z = 0.052 * Math.sin(time * 1.65 + s.phase);
  }
  for (const event of a.actions ?? []) {
    const t = (now - event.at) / event.ms;
    if (t >= 1) continue;
    // A defender sets its shield before the scheduled impact. Future
    // movement still contributes the remaining offset to the board position.
    if (t < 0 && event.kind === "hit") {
      if (t > -0.48) s.brace = Math.max(s.brace, smooth(1 + t / 0.48));
      continue;
    }
    const f = Math.max(0, t),
      pulse = Math.sin(f * Math.PI);
    if (event.path) {
      const path = event.path,
        k = smooth(f) * (path.length - 1),
        i = Math.min(path.length - 2, Math.floor(k)),
        u = k - i;
      const [x, z] = path[i],
        [X, Z] = path[i + 1],
        end = path.at(-1);
      let dx = X - x,
        dz = Z - z;
      root.position.x += x + dx * u - end[0];
      root.position.z += z + dz * u - end[1];
      // Ease around a bend inside the intermediate hex. Position and
      // tangent come from the same quadratic, so the rider never snaps.
      const knot = Math.round(k),
        inset = 0.18,
        offset = k - knot;
      if (knot > 0 && knot < path.length - 1 && Math.abs(offset) < inset) {
        const [ax, az] = path[knot - 1],
          [bx, bz] = path[knot],
          [cx, cz] = path[knot + 1];
        const w = (offset + inset) / (2 * inset);
        const bend = (inset - Math.abs(offset)) ** 2 / (4 * inset);
        root.position.x += (cx - 2 * bx + ax) * bend;
        root.position.z += (cz - 2 * bz + az) * bend;
        dx = (bx - ax) * (1 - w) + (cx - bx) * w;
        dz = (bz - az) * (1 - w) + (cz - bz) * w;
      }
      if (t < 0) continue;
      s.speed = smooth(Math.min(1, pulse * 2.25));
      s.travel = (smooth(f) * patrolLength(path)) / a.scale;
      const angle = Math.atan2(dx, dz) - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * s.speed;
    } else if (event.kind === "raise") {
      root.position.y -= 0.48 * (1 - smooth(f));
      root.scale.multiplyScalar(0.28 + 0.72 * smooth(f));
      root.rotation.y += 0.32 * pulse;
    } else if (event.kind === "rout") {
      root.rotation.z += f * 1.3;
      root.position.z += f * 0.56 * (a.yaw ? 1 : -1);
      root.scale.multiplyScalar(1 - f * f);
    } else if (event.kind === "rally") s.rally = pulse;
    else if (event.kind === "strike" || event.kind === "hit") {
      const hit = event.kind === "hit";
      if (t < 0) continue;
      const peak = hit ? 0.26 : event.ranged ? 0.23 : 0.46;
      const load = hit || event.ranged ? 0 : 0.185;
      const action =
        f < peak
          ? smooth(Math.max(0, (f - load) / (peak - load)))
          : 1 - smooth((f - peak) / (1 - peak));
      const windup = f < peak && load ? Math.sin((Math.PI * f) / peak) ** 2 : 0;
      const distance =
        action *
          (hit ? 0.14 : event.ranged ? 0.055 : event.charge ? 0.52 : 0.3) -
        windup * 0.045;
      root.position.x += event.x * distance;
      root.position.z += event.z * distance;
      if (hit) {
        s.hit = action;
        s.brace = Math.max(s.brace, 1 - smooth(f));
      } else {
        const angle = Math.atan2(event.x, event.z) - root.rotation.y;
        root.rotation.y +=
          Math.atan2(Math.sin(angle), Math.cos(angle)) *
          smooth(Math.min(1, pulse * 2));
        s.strike = action;
        s.windup = windup;
      }
    }
  }
  if(a.walkHeight)root.position.y+=a.walkHeight(root.position.x,root.position.z)-a.y;
  if (a.retired && now >= a.retired) root.scale.setScalar(0.00001);
  root.updateMatrix();
  if (s.articulate) {
    s.articulate(time);
    if (!s.sculpted)
      for (const j of s.joints.values()) j.local.premultiply(s.root.matrix);
  } else for (const j of s.joints.values()) pose(j, time, s);
}
export function populate(group, models, placements, surface, rig, options) {
  if (options.book)
    return sculptedGroup(
      group,
      models,
      placements,
      surface,
      rig,
      options,
      identity,
      animateFormation,
    );
  const { region, pen, hero = false, quality = 1 } = options;
  const batches = new Map(),
    part = new T.Object3D(),
    animated = [],
    updates = [];
  const ids = new Set();
  for (const a of placements) {
    const { id, phase } = identity(a, region),
      root = new T.Object3D();
    ids.add(id);
    const entity = {
      a,
      phase,
      root,
      gallop: a.model.endsWith("heavy"),
      joints: new Map(),
    };
    root.position.set(a.x, a.y, a.z);
    root.rotation.y = a.yaw ?? 0;
    root.scale.setScalar(a.scale);
    root.updateMatrix();
    const level =
      a.tier ??
      (hero
        ? 2
        : a.scale < 0.34
          ? 0
          : a.scale < 0.56
            ? Math.min(1, quality)
            : quality);
    const binding = bindSoldier(entity, id, models[id].parts);
    for (const p of models[id].parts) {
      const info = p.metadata;
      if (info.detail > level) continue;
      const kind = p.geometry.descriptorId;
      const moving =
        (info.rig && !(info.rig === "leaves" && (level === 0 || phase > 2))) ||
        a.actions?.length;
      const key = kind + (moving ? "/pose" : "/static");
      if (!batches.has(key))
        batches.set(key, { kind, items: [], transforms: [] });
      const batch = batches.get(key);
      part.position.fromArray(p.transform.position);
      part.quaternion.fromArray(p.transform.rotation);
      part.scale.fromArray(p.transform.scale);
      part.updateMatrix();
      const world = new T.Matrix4().multiplyMatrices(root.matrix, part.matrix);
      let joint = binding?.get(p);
      if (!joint && moving) {
        const k = info.rig + "/" + info.pivot.join(",");
        if (!entity.joints.has(k))
          entity.joints.set(k, {
            name: info.rig.startsWith("crop-") ? "crop" : info.rig,
            pivot: info.pivot,
            angles: new T.Euler(),
            local: new T.Matrix4(),
          });
        joint = entity.joints.get(k);
      }
      batch.transforms.push(...world.elements);
      const extent = Math.max(...p.transform.scale) * a.scale;
      const ink =
        info.detail >= 2
          ? 0
          : Math.min(1, extent * (hero ? 5.3 : 3.8)) * (info.detail ? 0.55 : 1);
      batch.items.push({
        joint,
        part: joint ? part.matrix.clone() : null,
        tint: new T.Color(p.material.metadata.tint),
        response: response[info.finish] ?? response.paint,
        ink,
      });
    }
    if (entity.joints.size) animated.push(entity);
  }
  for (const { kind, items, transforms } of batches.values()) {
    const instances = instanceGeometry(kind, transforms),
      geom = (quality === 0 && !hero && distant[kind] ? distant : shapes)[
        kind
      ]();
    geom.setAttribute(
      "response",
      new T.InstancedBufferAttribute(
        new Float32Array(items.flatMap((v) => v.response)),
        3,
      ),
    );
    geom.setAttribute(
      "inkWidth",
      new T.InstancedBufferAttribute(
        new Float32Array(items.map((v) => v.ink)),
        1,
      ),
    );
    const mesh = new T.InstancedMesh(
      geom,
      surface(rig.materials.paint, { props: true, hero }),
      instances.count,
    );
    mesh.instanceMatrix.array.set(instances.transforms);
    items.forEach((v, i) => mesh.setColorAt(i, v.tint));
    mesh.receiveShadow = mesh.castShadow = true;
    if (items[0].joint) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      updates.push({ mesh, items });
    }
    group.add(mesh);
    if (items.some((v) => v.ink > 0.21)) group.add(inkHull(mesh, pen));
  }
  const tmp = new T.Matrix4();
  return {
    count: ids.size,
    parts: group.children.reduce((n, c) => n + (c.castShadow ? c.count : 0), 0),
    update(now) {
      for (const s of animated) animateFormation(s, now);
      for (const { mesh, items } of updates) {
        for (let i = 0; i < items.length; i++) {
          const { joint, part } = items[i];
          mesh.setMatrixAt(i, tmp.multiplyMatrices(joint.local, part));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
