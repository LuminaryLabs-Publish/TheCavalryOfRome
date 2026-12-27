// Bind the same Nexus assembly to the Blender part table and the primitive
// fallback. Subdivide existing hinges by authored pieces, never by vertex Y.
// The endpoints of a rod survive every tier, even if its bevels do not.
import * as T from "../vendor/graphics.mjs";
const tau = Math.PI * 2;
const mountedStride = 2.04,
  infantryStride = 0.97;
const vector = (p) => new T.Vector3().fromArray(p);
const center = (part) => vector(part.transform.position);
const endOf = (part, start) => center(part).multiplyScalar(2).sub(start);
const phases = {
  legBL: 0,
  legBR: 0.16,
  legFL: 0.45,
  legFR: 0.61,
  footL: 0,
  footR: 0.5,
};
const step = (x) => x * x * (3 - 2 * x);

// Solve in the sagittal plane. Preserve each section's lateral offset and
// length, including the opposite natural bend of a horse's rear hock.
function bindLeg(parts, name, joint, bind) {
  const [upper, lower] = parts
    .filter((p) => p.kind === "pole")
    .sort((a, b) => b.transform.position[1] - a.transform.position[1]);
  const hip = vector(upper.metadata.pivot);
  const knee = endOf(upper, hip);
  const ankle = endOf(lower, knee);
  const thigh = joint(name, hip),
    shin = joint(name + "/shin", knee),
    toe = joint(name + "/toe", ankle);
  const u = Math.hypot(hip.y - knee.y, hip.z - knee.z);
  const v = Math.hypot(ankle.y - knee.y, ankle.z - knee.z);
  const restU = Math.atan2(knee.z - hip.z, hip.y - knee.y);
  const restV = Math.atan2(ankle.z - knee.z, knee.y - ankle.y);
  const sign = name.startsWith("legB") ? -1 : 1;
  for (const part of parts) {
    const shoe = part.kind === "box" || part.kind === "taper";
    const h = part.transform.position[1];
    bind.set(
      part,
      shoe ? toe : part === lower || h < knee.y - 0.01 ? shin : thigh,
    );
  }
  const start = new T.Vector3();
  const mounted = name.startsWith("leg");
  const lead = name === "legFR" || name === "footR";
  const rear = name.startsWith("legB") || name === "footL";
  const stride = mounted ? mountedStride : infantryStride;
  const stance = mounted ? 0.245 : 0.374;
  return (body, cycle, speed, thrust, paw) => {
    const phase = (cycle + 1 - phases[name]) % 1;
    const swing = Math.max(0, (phase - stance) / (1 - stance));
    const envelope = Math.sin(Math.PI * swing);
    // The supporting foot moves backwards at exactly the speed of the
    // ground. In recovery the forward arc shortens the limb at the knee.
    const travel =
      phase <= stance
        ? stance / 2 - phase
        : // Hermite tangents preserve ground velocity into lift-off and landing.
          stance * (step(swing) - 0.5) -
          (1 - stance) * swing * (1 - swing) * (1 - 2 * swing);
    const lift = speed * envelope ** 2;
    // A lunge unfolds from behind. The near forefoot reaches, the
    // trailing leg stays back and the toe clears the ground in transit.
    const reachStep =
      thrust * (rear ? (mounted ? -0.19 : -0.093) : lead ? 0.105 : -0.074);
    const rise =
      lift * (mounted ? 0.202 : 0.114) +
      (lead ? 0.058 * (4 * thrust * (1 - thrust) + paw) : 0);
    start.copy(hip).applyMatrix4(body.local);
    const dz =
      ankle.z +
      speed * stride * travel +
      reachStep +
      (lead ? 0.077 * paw : 0) -
      start.z;
    const reach = Math.sqrt(Math.max(0, (u + v) ** 2 - dz * dz));
    const drop = Math.min(reach, start.y - ankle.y - rise);
    const dist = Math.hypot(drop, dz);
    const split = Math.acos(
      Math.max(-1, Math.min(1, (u * u + dist * dist - v * v) / (2 * u * dist))),
    );
    const flex = Math.atan2(dz, drop) + sign * split;
    const kneeY = start.y - u * Math.cos(flex);
    const kneeZ = start.z + u * Math.sin(flex);
    const toeY = start.y - drop,
      toeZ = start.z + dz;
    const dx = start.x - hip.x;
    positionLink(thigh, restU - flex, start.y, start.z, dx);
    positionLink(
      shin,
      restV - Math.atan2(toeZ - kneeZ, kneeY - toeY),
      kneeY,
      kneeZ,
      dx,
    );
    positionLink(
      toe,
      lift * (0.53 - 0.73 * swing) + (lead ? 0.155 * paw : 0),
      toeY,
      toeZ,
      dx,
    );
  };
}

function positionLink(joint, angle, y, z, dx) {
  const { pivot, local } = joint;
  local.makeRotationX(angle);
  const e = local.elements;
  e[12] = dx;
  e[13] = y - e[5] * pivot.y - e[9] * pivot.z;
  e[14] = z - e[6] * pivot.y - e[10] * pivot.z;
}

// Keep both ends of each rein sewn in place even when the horse nods
// while the rider leans back. Only stretch along its own longitudinal axis.
function bindRein(p, joint) {
  const half = new T.Vector3(0, p.transform.scale[1] / 2, 0).applyQuaternion(
    new T.Quaternion().fromArray(p.transform.rotation),
  );
  const bit = center(p).sub(half),
    grip = center(p).add(half);
  const axis = grip.clone().sub(bit),
    length = axis.length();
  axis.normalize();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    turn = new T.Quaternion();
  const m = joint.local,
    stretch = new T.Matrix4();
  joint.normal = new T.Matrix4();
  return (neck, rider) => {
    a.copy(bit).applyMatrix4(neck.local);
    b.copy(grip).applyMatrix4(rider.local).sub(a);
    const k = b.length() / length - 1;
    turn.setFromUnitVectors(axis, b.normalize());
    const { x, y, z } = axis;
    stretch.set(
      1 + k * x * x,
      k * x * y,
      k * x * z,
      0,
      k * x * y,
      1 + k * y * y,
      k * y * z,
      0,
      k * x * z,
      k * y * z,
      1 + k * z * z,
      0,
      0,
      0,
      0,
      1,
    );
    m.makeRotationFromQuaternion(turn).multiply(stretch);
    m.setPosition(a.sub(b.copy(bit).applyMatrix4(m)));
    joint.normal.copy(m).invert().transpose();
  };
}

function hinge(j, parent, pitch, yaw = 0, roll = 0, dy = 0) {
  const {
    pivot: { x, y, z },
    local,
    angles,
  } = j;
  angles.set(pitch, yaw, roll);
  local.makeRotationFromEuler(angles);
  const e = local.elements;
  e[12] = x - (e[0] * x + e[4] * y + e[8] * z);
  e[13] = y + dy - (e[1] * x + e[5] * y + e[9] * z);
  e[14] = z - (e[2] * x + e[6] * y + e[10] * z);
  if (parent) local.premultiply(parent.local);
}

export function bindSoldier(actor, id, parts) {
  if (!/^(attacker|defender)/.test(id)) return null;
  const { joints, gallop } = actor;
  const variant = Number(id.split("-")[1] || 0);
  const body = gallop ? "rider" : "infantry";
  const bow = id.includes("light") && variant === 1;
  const sling = id.includes("light") && variant === 2;
  const grip = center(
    parts.find(
      (p) =>
        p.metadata.rig === "weapon" &&
        p.metadata.finish === "skin" &&
        p.kind === "ball",
    ),
  );
  const collar = new T.Vector3(0, (gallop ? 0.655 : 0) + 0.906, 0);
  const bind = new Map(),
    limbs = new Map(),
    reins = [];
  function joint(name, pivot) {
    if (!joints.has(name))
      joints.set(name, {
        name,
        pivot,
        local: new T.Matrix4(),
        angles: new T.Euler(),
        ranges: [],
      });
    return joints.get(name);
  }
  for (const p of parts) {
    const { rig, pivot, finish } = p.metadata;
    const {
      position: [x, y, z],
      scale: [w, h],
    } = p.transform;
    if (Object.hasOwn(phases, rig)) {
      if (!limbs.has(rig)) limbs.set(rig, []);
      limbs.get(rig).push(p);
    } else if (
      rig === body &&
      y >= collar.y - 0.008 &&
      !(bow && x < -0.2 && z < -0.17)
    ) {
      bind.set(p, joint("head", collar));
    } else if (
      rig === "weapon" &&
      finish !== "skin" &&
      !(w === 0.138 && h < 0.12)
    ) {
      bind.set(p, joint("grip", grip));
    } else if (rig === "neck" && p.kind === "pole" && h > 0.5) {
      const j = joint("rein" + Math.sign(x), vector(pivot));
      bind.set(p, j);
      reins.push(bindRein(p, j));
    } else bind.set(p, joint(rig, vector(pivot)));
  }
  const legs = Array.from(limbs, ([name, group]) =>
    bindLeg(group, name, joint, bind),
  );
  const horse = joints.get("horse"),
    torso = joints.get(body),
    neck = joints.get("neck"),
    tail = joints.get("tail"),
    head = joints.get("head"),
    cape = joints.get("cape"),
    arm = joints.get("weapon"),
    blade = joints.get("grip"),
    shield = joints.get("shield");
  // A mounted guard carries the lance high, a wing lancer already carries
  // his forward. Aim at the same height instead of driving one into the dirt.
  const rest = gallop
    ? [0.255, 0.991, 0.255, 0.708][variant]
    : id.includes("light")
      ? 0.12
      : variant === 0 || variant === 3
        ? 0.166
        : 0;
  const stride = gallop ? mountedStride : infantryStride;
  actor.articulate = function (time) {
    const { speed, phase, strike, hit, brace, rally, windup, travel } = actor;
    const cycle = phase / tau + travel / stride;
    const wave = Math.sin(tau * cycle) * speed;
    const bounce = Math.cos(tau * cycle * (gallop ? 1 : 2)) * speed;
    const breath = Math.sin(time * 1.93 + phase);
    const gust = Math.sin(time * 2.43 + phase);
    const survey =
      Math.sin(time * 0.74 + phase) * Math.cos(time * 0.39 + phase);
    const idle = (1 - speed) * (1 - strike);
    const paw = gallop
      ? idle * Math.max(0, (Math.cos(time * 0.77 + phase) - 0.92) / 0.08) ** 2
      : 0;
    const thrust = bow ? 0 : strike;
    if (gallop) {
      hinge(
        horse,
        null,
        0.039 * wave + 0.014 * strike - 0.012 * hit,
        0,
        0,
        -0.059 * speed +
          0.014 * bounce -
          0.005 * (1 - breath) -
          0.015 * hit -
          0.022 * thrust,
      );
      hinge(
        neck,
        horse,
        0.048 * breath -
          0.1 * bounce +
          0.13 * strike -
          0.11 * hit +
          0.052 * survey * idle +
          0.088 * paw,
        0.096 * survey * idle,
        -0.02 * gust,
      );
      hinge(
        tail,
        horse,
        0.28 * speed + 0.11 * gust,
        0.24 * survey,
        0.18 * gust + 0.1 * wave,
      );
    }
    const pitch =
      0.024 * breath +
      0.13 * speed +
      0.046 * bounce +
      0.19 * strike -
      0.14 * windup -
      0.15 * hit -
      0.059 * rally;
    hinge(
      torso,
      horse,
      pitch,
      0.21 * windup - 0.23 * strike + 0.091 * wave,
      0.033 * wave + 0.042 * hit,
      gallop
        ? 0.017 * (speed - bounce)
        : -0.037 * speed + 0.012 * bounce - 0.022 * hit - 0.038 * thrust,
    );
    hinge(
      head,
      torso,
      -0.59 * pitch + 0.025 * survey,
      -0.45 * torso.angles.y + 0.23 * survey * idle,
      0.022 * gust,
    );
    hinge(
      cape,
      torso,
      0.072 + 0.061 * gust + 0.49 * speed + 0.093 * wave + 0.17 * strike,
      0.079 * gust,
      0.067 * wave,
    );
    const lift = bow ? -0.44 * strike : -0.39 * windup - 0.24 * strike;
    const shoulder =
      lift - 0.18 * hit - 0.66 * rally + 0.034 * breath + 0.21 * wave;
    hinge(
      arm,
      torso,
      shoulder,
      (gallop ? 0.121 : -0.073) * strike,
      0.11 * windup,
    );
    const reach = bow ? 0 : sling ? 1.98 : 1.53 - rest;
    hinge(
      blade,
      arm,
      (reach - pitch - shoulder) * strike - 0.33 * windup - 0.18 * wave,
      0.14 * strike,
      0.045 * gust,
    );
    if (shield)
      hinge(
        shield,
        torso,
        -0.51 * brace + 0.19 * hit + 0.13 * strike - 0.12 * wave,
        0.071 * breath + 0.37 * brace - 0.22 * hit,
        0.068 * rally,
      );
    for (const solve of legs) solve(horse ?? torso, cycle, speed, thrust, paw);
    for (const tether of reins) tether(neck, torso);
  };
  return bind;
}
