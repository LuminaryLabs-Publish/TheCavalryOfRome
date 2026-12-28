import * as T from "../vendor/graphics.mjs";
import { point } from "./war.mjs";
import { alive } from "./campaign.mjs";
// radius, upward impulse, gravity, density, tint, size, lifetime in ms
export const emitters = {
  dust: [0.75, 0.87, -1.82, 13, 0xdab77d, 0.068, 555],
  splash: [0.94, 1.42, -3.9, 16, 0xb2edec, 0.045, 545],
  sparks: [1.36, 3.54, -5, 29, 0xffce66, 0.056, 467],
  chips: [1.21, 2.6, -6.7, 15, 0xbd7247, 0.063, 565],
  celebration: [1.16, 2.9, -3.1, 33, 0xffdb79, 0.063, 1160],
  rally: [0.76, 2.3, -2.4, 14, 0xffda74, 0.047, 795],
  trail: [0.18, 0.32, -0.66, 7, 0xffffff, 0.031, 304],
  smoke: [0.22, 1.3, 0.04, 7, 0xada38e, 0.083, 2240],
  embers: [0.18, 1.02, -0.42, 6, 0xff8028, 0.029, 1160],
  wake: [0.48, 0.18, -0.53, 14, 0xdcfffc, 0.032, 901],
  rout: [1.24, 1.93, -4.2, 21, 0x9b3430, 0.069, 750],
  grass: [0.51, 0.47, -1.7, 7, 0x92954b, 0.041, 401],
};
export async function effects(engine, doc, group, settings, sound) {
  const sample = engine.n.sequence.prepare(doc),
    library = {};
  for (const [id, [r, h, g, n, c, size, ms]] of Object.entries(emitters)) {
    const { frames } = await sample.run({
      definition: {
        id,
        emitters: [
          {
            id,
            count: n,
            lifetimeTicks: 31,
            velocity: { min: [-r, h * 0.19, -r], max: [r, h, r] },
            acceleration: [0, g, 0],
            drag: 0.025,
          },
        ],
      },
    });
    library[id] = { frames, color: new T.Color(c), size, ms };
  }
  const cloud = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      }),
      512,
    ),
    shafts = new T.InstancedMesh(
      new T.CylinderGeometry(0.018, 0.026, 0.49, 5).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x7c4225 }),
      12,
    );
  cloud.instanceColor = new T.InstancedBufferAttribute(
    new Float32Array(512 * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  for (const mesh of [cloud, shafts]) {
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
  }
  const dummy = new T.Object3D(),
    tint = new T.Color();
  let pool = [],
    anchors = [],
    next = 0;
  function burst(name, x, y, z, at, voice, to) {
    if (!settings.motion) {
      if (voice) sound?.play(voice, x / 8);
      return;
    }
    if (pool.length >= 56) pool.shift();
    const source = library[name];
    pool.push({
      name,
      x,
      y,
      z,
      at,
      voice,
      to,
      source,
      ms:
        source.ms *
        (settings.fast && !["smoke", "embers", "wake"].includes(name)
          ? 0.49
          : 1),
      angle: at * 0.037 + x,
    });
  }
  function update(now, limited) {
    if (now > next) {
      for (const a of anchors.slice(0, limited ? 3 : 8)) {
        if (a.model === "ship")
          burst("wake", a.x - 0.37, 0.038, a.z + 0.08, now);
        else if (a.model === "bridge")
          burst("wake", a.x + 0.34, 0.093, a.z + 0.32, now);
        else {
          burst("smoke", a.x, a.y + a.scale * 0.87, a.z, now);
          if (a.model === "foundry")
            burst("embers", a.x, a.y + a.scale * 0.74, a.z, now);
        }
      }
      next = now + (limited ? 920 : 540);
    }
    const cap = limited ? 136 : settings.detail ? 512 : 280;
    let n = 0,
      k = 0;
    for (const e of pool) {
      const { name, x, y, z, at, source, ms, to, angle } = e;
      let t = (now - at) / ms;
      if (t < 0) continue;
      // A delayed first submission may miss an entire impact. Present a
      // representative sample once, without changing orders or replaying cues.
      if (!e.sampled && t > 0.84 && name !== "smoke" && name !== "wake")
        t = 0.43;
      e.sampled = true;
      if (e.voice) {
        sound?.play(e.voice, x / 8);
        e.voice = null;
      }
      if (t >= 1) continue;
      if (to && k < 12) {
        const dx = to[0] - x,
          dz = to[1] - z;
        dummy.position.set(x + dx * t, y + (to[2]||0)*t + 3.4 * t * (1 - t), z + dz * t);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.lookAt(
          dummy.position.x + dx,
          dummy.position.y + (to[2]||0) + 3.4 * (1 - 2 * t),
          dummy.position.z + dz,
        );
        dummy.updateMatrix();
        shafts.setMatrixAt(k++, dummy.matrix);
      }
      const frame = source.frames[Math.floor(t * 29)];
      const a = Math.cos(angle),
        b = Math.sin(angle);
      for (const {
        position: [u, v, w],
      } of frame.particles) {
        if (n >= cap) break;
        dummy.position.set(
          x + a * u - b * w + (to ? (to[0] - x) * t : 0),
          Math.max(0.037, y + v + (to ? 3.4 * t * (1 - t) : 0)),
          z + a * w + b * u + (to ? (to[1] - z) * t : 0),
        );
        const r =
          source.size * (1 - t * t) * (name === "smoke" ? 0.32 + 1.75 * t : 1);
        dummy.rotation.set(t * 4, n * 0.46, t * 7);
        dummy.scale.set(
          r,
          name === "sparks" ? r * 2.4 : r,
          name === "wake" ? r * 2 : r,
        );
        dummy.updateMatrix();
        cloud.setMatrixAt(n, dummy.matrix);
        cloud.setColorAt(
          n++,
          tint.copy(source.color).multiplyScalar(0.79 + 0.45 * Math.cos(n * 4)),
        );
      }
    }
    pool = pool.filter((e) => now < e.at + e.ms);
    shafts.count = k;
    cloud.count = n;
    if (n) {
      cloud.instanceColor.needsUpdate = true;
      cloud.instanceMatrix.needsUpdate = true;
    }
    if (k) shafts.instanceMatrix.needsUpdate = true;
  }
  return {
    burst,
    update,
    count: () => cloud.count,
    reset(placements = []) {
      pool = [];
      next = 0;
      shafts.count = cloud.count = 0;
      anchors = placements.filter((a) =>
        ["foundry", "city", "ship", "bridge"].includes(a.model),
      );
    },
  };
}
// Convert accepted engine events to a transient schedule. No callback can
// change the campaign or replay rewards. Use positions *at that event*.
export function cues(old, current, events, start, settings, weather, burst) {
  const clips = new Map(),
    positions = new Map(),
    last = new Map(),
    rate = settings.fast ? 0.46 : 1;
  for (const u of old?.units ?? []) positions.set(u.id, point(u));
  const unit = (id) =>
    current?.units.find((u) => u.id === id) ??
    old?.units.find((u) => u.id === id);
  function append(id, c) {
    if (!clips.has(id)) clips.set(id, []);
    clips.get(id).push(c);
  }
  let cursor = start;
  for (const e of events) {
    if (e.type === "unit-moved") {
      const id = e.unitId,
        u = unit(id);
      if (!u) continue;
      const path = [
          positions.get(id) ?? point(u),
          ...(e.path?.length ? e.path : [e]).map(point),
        ],
        ms = rate * (235 + path.length * 87);
      append(id, { path, at: cursor, ms });
      positions.set(id, path.at(-1));
      for (let i = 1; i < path.length; i++) {
        const [x, z] = path[i],
          at = cursor + (ms * (i - 0.6)) / (path.length - 1);
        const wet =
          weather === "rain" ||
          current?.features.some(
            (f) =>
              f.type === "bridge" &&
              Math.hypot(point(f)[0] - x, point(f)[1] - z) < 0.1,
          );
        burst(
          wet ? "splash" : "dust",
          x,
          0.18,
          z,
          at,
          wet
            ? "water"
            : e.charge
              ? "charge"
              : u.type === "heavy"
                ? "hoof"
                : "step",
        );
        if (!wet) burst("grass", x, 0.18, z, at + 28);
      }
      cursor += ms * 0.86;
    } else if (["unit-attacked", "counterattacked"].includes(e.type)) {
      const a = e.attackerId,
        b = e.defenderId;
      if (!unit(a) || !unit(b)) continue;
      const [x, z] = positions.get(a) ?? point(unit(a)),
        [tx, tz] = positions.get(b) ?? point(unit(b)),
        r = Math.hypot(tx - x, tz - z) || 1;
      const dir = { x: (tx - x) / r, z: (tz - z) / r },
        ranged = r > 2.1,
        ms = (e.charge ? 495 : 390) * rate;
      const impact = cursor + (ranged ? 304 * rate : ms * 0.46);
      append(a, {
        kind: "strike",
        ...dir,
        ranged,
        at: cursor,
        ms,
        charge: e.charge,
      });
      append(b, { kind: "hit", ...dir, at: impact, ms: rate * 267 });
      if (ranged) burst("trail", x, 0.79, z, cursor, "arrow", [tx, tz]);
      if (e.charge) burst("dust", x, 0.24, z, cursor, "charge");
      burst("sparks", tx, 0.68, tz, impact, "clash");
      burst("chips", tx, 0.57, tz, impact + 31, "impact");
      last.set(b, impact);
      cursor = impact + ms * 0.26;
    } else if (e.type === "formation-rallied" && unit(e.unitId)) {
      append(e.unitId, { kind: "rally", at: cursor, ms: rate * 540 });
      const [x, z] = point(unit(e.unitId));
      burst("rally", x, 0.37, z, cursor);
    }
  }
  for (const u of old?.units ?? []) {
    const v = unit(u.id);
    if (alive(u) && v && !alive(v)) {
      const at = last.get(u.id) ?? start,
        [x, z] = positions.get(u.id);
      append(u.id, { kind: "rout", at, ms: rate * 460 });
      burst("rout", x, 0.45, z, at, "rout");
    }
  }
  return clips;
}
