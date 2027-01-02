import { wayside, footpath, patchAt } from "./riding.mjs";
import { toWorld, rotation } from "./valley-space.mjs";

// Place props in the same frame as their feature cells. A district can
// also supply the nearby structures for a mounted scouting window.
export function structures(region, world) {
  const items = [];
  for (const s of region.sites) {
    const yaw = rotation(s);
    function put(model, a, b, scale, angle, r = 0) {
      const [x, z] = toWorld(s, a, b),
        y = world.height(x, z);
      items.push({
        model,
        x,
        z,
        y,
        scale: scale * s.scale,
        yaw: angle + yaw,
        r: r * s.scale,
        tier: 0,
      });
    }
    for (const pad of s.pads)
      items.push({ ...pad, y: world.height(pad.x, pad.z), tier: 0 });
    for (const a of s.land?.cells ?? []) {
      if (a.type === "wood")
        for (let k = -1; k <= 1; k++)
          put(
            ["alpine", "pine"].includes(region.biome) ? "pine" : "cypress",
            a.x + 0.32 * k,
            a.z - 0.65 + Math.abs(k) * 0.1,
            0.39,
            k,
            0.13,
          );
      if (a.type === "bridge") put("bridge", a.x, a.z, 0.94, 0);
      if (a.type === "farm")
        put("villa", a.x + 0.35, a.z - 0.41, 0.315, 0.22, 0.28);
      if (a.type === "rock") put("rock", a.x, a.z, 0.94, 0, 0.45);
    }
  }
  return items;
}

// Near detail is disposable. It samples the permanent terrain, never builds
// a second riding surface or moves the underlying flags and collision pads.
export function nearDetail(land, world, state) {
  const regions = land.regions;
  const props = regions.flatMap((region) => {
    const values = structures(region, land);
    for (const site of region.sites) {
      const [x, z] = toWorld(site, 1.18, -1.4);
      const held =
        region === world
          ? state.held.includes(site.i)
          : !site.i ||
            state.record.some(
              (r) =>
                r.win &&
                r.chapter === region.frame.chapter &&
                r.target === site.i,
            );
      values.push({
        x,
        z,
        y: land.height(x, z),
        model: held ? "rome" : "enemy",
        scale: 0.7 * site.scale,
        yaw: 0,
      });
    }
    return values;
  });
  const buckets=new Map(),tileSize=world.profile.size;
  const key=(x,z)=>Math.floor(x/tileSize)+"/"+Math.floor(z/tileSize);
  for(const item of props){
    const k=key(item.x,item.z);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(item);
  }
  return function load(tx, tz) {
    const patch = patchAt(world, tx, tz, regions),
      { size } = world.profile;
    const { x, z } = patch,
      n = 24,
      delta = size / n;
    const mesh = { n, delta, x, z, h: [], water: [], trail: [] };
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const a = x + i * delta,
          b = z + j * delta;
        mesh.h.push(land.height(a, b));
        mesh.water.push(+land.blocked(a, b));
        mesh.trail.push(footpath(patch.roads, a, b));
      }
    const places = (buckets.get(key(x,z))??[]).slice();
    const scattered = wayside({ patch: { ...patch, sites: [] }, mesh }).places;
    for (const a of scattered) {
      if (
        land.blocked(a.x, a.z) ||
        patch.sites.some((s) => Math.hypot(a.x - s.x, a.z - s.z) < s.r)
      )
        continue;
      places.push({ ...a, y: land.height(a.x, a.z) });
    }
    return { mesh, places };
  };
}
