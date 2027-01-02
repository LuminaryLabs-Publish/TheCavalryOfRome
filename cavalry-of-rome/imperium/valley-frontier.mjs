import * as T from "../vendor/graphics.mjs";
import { streamDistricts, ground, patchAt, waterAt } from "./riding.mjs";
import { tileGeometry } from "./ride-view.mjs";
import { roadsFor } from "./valley-roads.mjs";
import { survey } from "./survey.mjs";
import { toWorld, rotation } from "./valley-space.mjs";

// Frontier has no story chapter coordinates. Keep its seeded, unbounded
// survey and border transforms. The visible sector and saddle share pages.
export async function frontierGround(game, map, rig, surface) {
  const world = await game.ridingGround({ x: 0, z: 0 });
  const stream = streamDistricts(game, world);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight();
  const groups = new Map(),
    size = world.profile.size;
  const sky = new T.HemisphereLight(),
    rim = new T.DirectionalLight();
  scene.add(sun, sun.target, sky, rim);
  for (const l of rig.lights) {
    const o = { sky, sun, rim }[l.id];
    o.color.set(l.color);
    o.intensity = l.intensity;
    if (l.position) o.position.set(...l.position);
    if (l.metadata.ground) o.groundColor.set(l.metadata.ground);
  }
  scene.background = new T.Color(rig.fogTint);
  scene.fog = new T.Fog(rig.fogTint, 75, 198);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.1,
    far: 160,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.autoUpdate = false;
  sun.shadow.normalBias = 0.02;
  const soil = surface(rig.materials.soil, { vertexColors: true });
  const hash = (i, j) => i + "/" + j;
  async function load(tx, tz, local = false) {
    const k = hash(tx, tz);
    if (groups.has(k)) return groups.get(k);
    const patch = local ? patchAt(world, tx, tz) : await stream.prepare(tx, tz);
    const { mesh, places } = await game.rangeTile(patch);
    const node = new T.Mesh(tileGeometry(mesh, patch), soil);
    node.position.set(mesh.x, 0, mesh.z);
    node.receiveShadow = true;
    scene.add(node);
    const item = { node, mesh, places, local };
    groups.set(k, item);
    return item;
  }
  // Retain a fixed working set around the campaign. Extra reconnaissance
  // pages are evicted by the same 5 × 5 window as the rider.
  for (let j = -5; j <= 4; j++) {
    for (let i = -6; i <= 5; i++) await load(i, j, true);
    await new Promise((r) => requestAnimationFrame(r));
  }
  const height = (x, z) => {
    const tile = groups.get(hash(Math.floor(x / size), Math.floor(z / size)));
    return tile ? ground(tile.mesh, x, z) : null;
  };
  for (const s of world.sites) {
    s.scale = 1;
    s.pads = s.pads.map((a) => ({ ...a, yaw: a.yaw + rotation(s) }));
    const paths = s.land
      ? survey({
          request: {
            map,
            battle: { target: s.i, features: s.land.cells, land: s.land },
          },
        }).chart.routes
      : [];
    s.paths = paths.map((line) => line.map((v) => toWorld(s, ...v)));
  }
  const road = roadsFor(world, map, {
    height,
    limit: Infinity,
    water: () => null,
  });
  scene.add(road.group);
  return {
    scene,
    sun,
    regions: [world],
    sites: world.sites,
    stream,
    limit: 62,
    spec: { unit: 58, fov: 60 },
    stats: { fields: 10, tradeRoads: map.edges.length, frontier: world.key },
    height: (x, z) => (height(x, z) === null ? null : road.floor(x, z)),
    blocked: (x, z) => waterAt(stream.here(x, z)?.sites ?? [], x, z),
    load,
    release(tile) {
      if (tile.local) return;
      tile.node.removeFromParent();
      tile.node.geometry.dispose();
      groups.delete(hash(tile.mesh.x / size, tile.mesh.z / size));
    },
    update(camera, focus) {
      const range = camera.position.distanceTo(focus);
      scene.fog.near = Math.max(14, range * 0.7);
      scene.fog.far = Math.max(32, range * 1.65);
      for (const tile of groups.values())
        tile.node.visible =
          Math.hypot(tile.mesh.x + 8 - focus.x, tile.mesh.z + 8 - focus.z) <
          scene.fog.far + 14;
    },
  };
}
