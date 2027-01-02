// Blender packs the local meshes. The Nexus object registry owns climate tint,
// articulation, surface response and the persistent identity of each part.
import { bindSoldier } from "./formation-rig.mjs";
import * as T from "../vendor/graphics.mjs";
import { instanceGeometry } from "../vendor/runtime.mjs";
import { inkHull, response } from "./ink.mjs";

export function readTier(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0) !== 0x43523031)
    throw Error("Unsupported Rome mesh version");
  const bytes = view.getUint32(4, true);
  const table = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 8, bytes)),
  );
  const entries = new Map();
  let offset = 0;
  for (const [name, [start, n, triangles]] of Object.entries(table)) {
    if (start !== offset || !(n > 0 && n < 65536 && triangles > 0))
      throw Error("Bad mesh directory for " + name);
    const length = n * 11 + triangles * 6;
    entries.set(name, {
      view: new DataView(buffer, 8 + bytes + start, length),
      n,
      triangles,
    });
    offset += length;
  }
  if (offset + 8 + bytes !== buffer.byteLength)
    throw Error("Unexpected mesh length");
  return entries;
}

async function tierFile(tier) {
  try {
    const res = await fetch(new URL("./meshes/" + tier + ".nmb", import.meta.url),
      {priority: tier === "hero" ? "low" : "auto"});
    if (!res.ok) throw Error(res.statusText);
    const decoded = res.body.pipeThrough(new DecompressionStream("gzip"));
    const data = readTier(await new Response(decoded).arrayBuffer());
    if (data.size !== (tier === "far" ? 9 : 83))
      throw Error("Incomplete mesh set");
    return data;
  } catch (err) {
    console.warn("Blender tier unavailable", tier, err.message);
    return new Map();
  }
}

export async function loadSculptures() {
  const [play,far] = await Promise.all(["play","far"].map(tierFile));
  if (!play.size) return null;
  // Start the close-up download alongside the first world build. Every
  // model has a playable mesh if the larger pack is late or unavailable.
  let pending;
  return {
    play, far, hero: new Map(),
    warm() {
      return pending ??= tierFile("hero").then(data => {this.hero=data;});
    }
  };
}

function prepare(record, parts, actor, hero, id) {
  const { view, n, triangles } = record;
  const geometry = new T.BufferGeometry();
  const attribute = (name, width) => {
    const buffer = new T.BufferAttribute(new Float32Array(n * width), width);
    geometry.setAttribute(name, buffer);
    return buffer.array;
  };
  const pos = attribute("position", 3),
    norm = attribute("normal", 3),
    uv = attribute("uv", 2);
  const rgb = attribute("color", 3),
    finish = attribute("response", 3),
    ink = attribute("inkWidth", 1);
  const binding = bindSoldier(actor, id, parts);
  const surfaces = parts.map((p) => {
    const { finish, rig, pivot, detail } = p.metadata;
    let joint = binding?.get(p);
    if (!joint && rig) {
      const key = rig + "/" + pivot.join(",");
      if (!actor.joints.has(key))
        actor.joints.set(key, {
          name: rig.startsWith("crop-") ? "crop" : rig,
          pivot,
          angles: new T.Euler(),
          local: new T.Matrix4(),
          ranges: [],
        });
      joint = actor.joints.get(key);
    }
    const size = Math.max(...p.transform.scale);
    return {
      joint,
      color: new T.Color(p.material.metadata.tint),
      response: response[finish] ?? response.paint,
      ink:
        detail === 2
          ? 0
          : Math.min(1, size * (hero ? 5.3 : 3.8)) * (detail ? 0.47 : 1),
    };
  });
  for (let i = 0, k = 0; i < n; i++, k += 11) {
    const part = surfaces[view.getUint8(k + 9)];
    const gain = view.getUint8(k + 10) / 150;
    const j = 3 * i;
    const x = (pos[j] = view.getInt16(k, true) / 8192);
    const y = (pos[j + 1] = view.getInt16(k + 2, true) / 8192);
    const z = (pos[j + 2] = view.getInt16(k + 4, true) / 8192);
    norm[j] = view.getInt8(k + 6) / 127;
    norm[j + 1] = view.getInt8(k + 7) / 127;
    norm[j + 2] = view.getInt8(k + 8) / 127;
    // Fixed oblique rest-space grain, continuous over every bevel and seam.
    uv[2 * i] = 0.84 * x + 0.41 * z;
    uv[2 * i + 1] = 0.86 * y - 0.36 * z + 0.11 * x;
    rgb[j] = part.color.r * gain;
    rgb[j + 1] = part.color.g * gain;
    rgb[j + 2] = part.color.b * gain;
    finish.set(part.response, j);
    ink[i] = part.ink;
    if (part.joint) {
      const ranges = part.joint.ranges;
      if (ranges.at(-1) === j) ranges[ranges.length - 1] += 3;
      else ranges.push(j, j + 3);
    }
  }
  const idx = new Uint16Array(triangles * 3);
  for (let i = 0, k = 11 * n; i < idx.length; i++, k += 2) {
    idx[i] = view.getUint16(k, true);
    if (idx[i] >= n) throw Error("Mesh index out of range");
  }
  geometry.setIndex(new T.BufferAttribute(idx, 1));
  return geometry;
}

// Rest coordinates never accumulate error. Transform the smooth outline normals
// and painted normals together. The reins stretch along their own axis and
// use the inverse transpose. Every hull shares its paint position buffer.
function bindPose(mesh, hull, actor) {
  const { position, normal } = mesh.geometry.attributes;
  const edge = hull.geometry.attributes.normal;
  const buffers = [position, normal, edge].map((a, i) => {
    a.setUsage(T.DynamicDrawUsage);
    return {
      attribute: a,
      base: a.array.slice(),
      dst: a.array,
      translate: i === 0,
    };
  });
  return () => {
    for (const joint of actor.joints.values()) {
      for (const { base, dst, translate } of buffers) {
        const m = (!translate && joint.normal ? joint.normal : joint.local)
          .elements;
        const x0 = translate ? m[12] : 0,
          y0 = translate ? m[13] : 0,
          z0 = translate ? m[14] : 0;
        for (let k = 0; k < joint.ranges.length; k += 2) {
          const end = joint.ranges[k + 1];
          for (let i = joint.ranges[k]; i < end; i += 3) {
            const x = base[i],
              y = base[i + 1],
              z = base[i + 2];
            dst[i] = m[0] * x + m[4] * y + m[8] * z + x0;
            dst[i + 1] = m[1] * x + m[5] * y + m[9] * z + y0;
            dst[i + 2] = m[2] * x + m[6] * y + m[10] * z + z0;
          }
        }
      }
    }
    for (const b of buffers) b.attribute.needsUpdate = true;
  };
}

export function sculptedGroup(
  group,
  models,
  placements,
  surface,
  rig,
  options,
  identity,
  animate,
) {
  const { region, pen, hero = false, quality = 1, book } = options;
  const batches = new Map(),
    ids = new Set(),
    moving = [];
  for (const a of placements) {
    const { id, phase } = identity(a, region);
    ids.add(id);
    // Small background crowns use the far silhouette. Limit full geometric
    // detail to the command models and the largest nearby groves at high zoom.
    const farTree = book.far.has(id);
    const tiny = a.scale < (options.battlefield ? 0.56 : 0.31);
    const level =
      a.tier ??
      (hero
        ? quality
        : farTree && tiny && quality < 2
          ? 0
          : quality === 2 &&
              (a.scale < (farTree ? 0.355 : 0.45) ||
                (options.battlefield && Math.hypot(a.x, a.z) > 8.16))
            ? 1
            : quality);
    const tier =
      level === 2 && book.hero.has(id)
        ? "hero"
        : level === 0 && book.far.has(id)
          ? "far"
          : "play";
    // Repeated vegetation and masonry share a draw. Individual action clips
    // need independent pose buffers for combatants in the same regiment.
    const key =
      tier +
      "/" +
      id +
      (a.ride || a.actions?.length || a.route ? "/" + batches.size : "");
    if (!batches.has(key)) batches.set(key, { id, tier, actors: [] });
    const root = new T.Object3D();
    root.position.set(a.x, a.y, a.z);
    root.rotation.y = a.yaw ?? 0;
    root.scale.setScalar(a.scale);
    root.updateMatrix();
    batches.get(key).actors.push({
      a,
      phase,
      root,
      gallop: a.model.endsWith("heavy"),
      joints: new Map(),
      sculpted: true,
    });
  }
  for (const { id, tier, actors } of batches.values()) {
    const actor = actors[0];
    const geo = prepare(book[tier].get(id), models[id].parts, actor, hero, id);
    const instances = instanceGeometry(
      id,
      actors.flatMap((s) => s.root.matrix.elements),
    );
    const paint = surface(rig.materials.paint, {
      props: true,
      hero: hero || tier === "hero",
      vertexColors: true,
    });
    const mesh = new T.InstancedMesh(geo, paint, instances.count);
    mesh.name = tier + "/" + id;
    mesh.instanceMatrix.array.set(instances.transforms);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (tier === "far") {
      // Thin the ink only. Far crowns must still shade the ground when
      // switching between overview, inspection and reduced geometry.
      const ink = geo.attributes.inkWidth.array;
      for (let i = 0; i < ink.length; i++) ink[i] *= 0.42;
    }
    const hull = inkHull(mesh, pen);
    group.add(hull);
    if (tier === "far") continue;
    // Animated crowns and idle formations share one deformation. Their
    // roots remain in the original instance buffer until they actually move.
    const moveRoots = actors.some(
      ({ a }) => a.ride || a.route || a.actions?.length || a.model === "ship",
    );
    if (actor.joints.size || moveRoots) {
      mesh.frustumCulled = false;
      if (moveRoots) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      moving.push({
        actors,
        moveRoots,
        mesh,
        deform: actor.joints.size ? bindPose(mesh, hull, actor) : null,
      });
    }
  }
  return {
    count: ids.size,
    parts: placements.length,
    update(now) {
      for (const { actors, moveRoots, mesh, deform } of moving) {
        if (moveRoots) {
          for (let i = 0; i < actors.length; i++) {
            animate(actors[i], now);
            mesh.setMatrixAt(i, actors[i].root.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
        } else animate(actors[0], now);
        deform?.();
      }
    },
  };
}
