import { project, local } from "./riding.mjs";
import { storyPoint } from "./landscape.mjs";
import { mapFor } from "./war.mjs";
import { survey } from "./survey.mjs";

export const toWorld = (p, u, v) => project(p, u * p.scale, v * p.scale);
export const toField = (p, x, z) => local(p, x, z).map((t) => t / p.scale);
export const rotation = (p) => Math.atan2(-p.c, -p.s);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const nearest = (list, p) =>
  list.reduce((a, b) => (distance(p, a) <= distance(p, b) ? a : b));

// Place every theater together in a stable order. Later chapters and save
// resumes must never change the patch occupied by an earlier battlefield.
export function placeSites({ anchors: { sites, excluded }, spec }) {
  const limit = spec.span / (2 * spec.unit) - 1;
  const reserved = [...excluded],
    slots = [];
  for (const p of sites) {
    const scale = p.first ? 1 : spec.siteScale;
    const r = p.i ? spec.margin * scale : 1.95;
    let slot;
    for (let j = 0; j <= 2400; j++) {
      const a = j * 2.399963229728653,
        d = 1.12 * Math.sqrt(j);
      const x = p.x + Math.cos(a) * d,
        z = p.z + Math.sin(a) * d;
      if (Math.max(Math.abs(x), Math.abs(z)) + r > limit) continue;
      if (
        !p.first &&
        reserved.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < (r + b.r) ** 2)
      )
        continue;
      slot = { x, z, r, scale, shift: d };
      break;
    }
    if (!slot) throw Error("No dry site for " + p.chapter + "/" + p.i);
    slots.push(slot);
    reserved.push(slot);
  }
  return { plan: { spec, slots } };
}
export const placementOp = {
  id: "rome.sites",
  version: "1",
  pure: true,
  inputs: { anchors: "object", spec: "object" },
  outputs: { plan: "object" },
  execute: placeSites,
};

export function anchorsFor(regions, unit) {
  const sites = [];
  for (const region of regions) {
    const chapter = region.frame.chapter,
      map = mapFor(chapter);
    const camp = storyPoint(
      chapter,
      map.sites[0].x,
      map.sites[0].z,
      null,
      map.sites[1],
    );
    for (const p of region.sites) {
      sites.push({
        chapter,
        i: p.i,
        x: (p.land?.cx ?? camp.x) / unit,
        z: (p.land?.cz ?? camp.z) / unit,
        first: !chapter && p.i === 1,
      });
    }
  }
  return sites.sort((a, b) => Number(b.first) - Number(a.first));
}
export function prepareDistrict(region, map, slots, spec) {
  region.legacy = region.sites;
  region.profile = { ...region.profile, revision: spec.revision };
  region.sites = region.legacy.map((old) => {
    const s = { ...old, ...slots[old.i], chapter: region.frame.chapter };
    const chart = s.land
      ? survey({
          request: {
            map,
            battle: { target: s.i, features: s.land.cells, land: s.land },
          },
        }).chart
      : {
          routes: [],
          settlements: [
            { model: "city", x: 0, z: 0, scale: 1.3, r: 1.86, yaw: 0.41 },
          ],
        };
    s.paths = chart.routes.map((line) => line.map((v) => toWorld(s, ...v)));
    s.pads = chart.settlements.map((a) => {
      const [x, z] = toWorld(s, a.x, a.z);
      return {
        ...a,
        x,
        z,
        r: a.r * s.scale,
        scale: a.scale * s.scale,
        yaw: a.yaw + rotation(s),
      };
    });
    return s;
  });
  region.roads = [];
  return region;
}
export function migratePose(saved, region) {
  if (!saved || saved.key !== region.key || saved.revision !== 2 || region.home)
    return saved;
  const translate = (p) => {
    if (!p || ![p.x, p.z].every(Number.isFinite)) return p;
    const old = nearest(region.legacy, p),
      dest = region.sites[old.i];
    const [x, z] = toWorld(dest, ...local(old, p.x, p.z));
    return { ...p, x, z };
  };
  return {
    ...translate(saved),
    bearing: translate(saved.bearing),
    revision: region.profile.revision,
  };
}
