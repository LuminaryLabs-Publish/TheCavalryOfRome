import {visibleBatches} from "./valley-batches.mjs";
import {coastline} from "./coast.mjs";
import * as T from "../vendor/graphics.mjs";
import { takeSurvey } from "./survey-loader.mjs";
import { buildLandscape } from "../src/renderer.js";
import { prepareWater } from "../src/water-safe-renderer.js";
import { applyPropClearance } from "../src/prop-safe-renderer.js";
import { applyVisualUpgrades } from "../src/visual-upgrade-renderer.js";
import { landMaterials } from "./land-materials.mjs";
import {
  anchorsFor,
  prepareDistrict,
  nearest,
} from "./valley-space.mjs";
import { streamSurvey, waterways } from "./valley-mesh.mjs";
import { roadsFor } from "./valley-roads.mjs";
import { mapFor } from "./war.mjs";

export function originalSurvey(renderer, samples = {}) {
  const raw = new T.Scene();
  const atlas = buildLandscape(raw, samples);
  const settle = prepareWater(raw);
  applyPropClearance(raw);
  applyVisualUpgrades(raw, renderer, samples.slopes);
  settle();
  return { raw, atlas, settle };
}

// Retain original transforms outside the tactical footprint. Carry vegetation
// with changes in height and keep the command grid clear of unrelated props.
function groundInstances(atlas, terrain, sites, unit) {
  const matrix = new T.Matrix4();
  for (const layer of [
    atlas.treeLines,
    atlas.rockOutcrops,
    atlas.environmentDressing,
    atlas.farmsteads,
    atlas.villageClusters,
  ]) {
    layer.traverse((o) => {
      if (!o.isInstancedMesh) return;
      let count = 0;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, matrix);
        const e = matrix.elements,
          x = e[12] / unit,
          z = e[14] / unit;
        const site = sites.find(
          (p) =>
            Math.abs(p.x - x) < p.r &&
            Math.abs(p.z - z) < p.r &&
            Math.hypot(p.x - x, p.z - z) < p.r,
        );
        if (site) {
          if (
            Math.hypot(site.x - x, site.z - z) <
              (site.land ? 7.85 * site.scale : site.r) ||
            site.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.1)
          )
            continue;
          e[13] += (terrain.height(x, z) - terrain.base(x, z)) * unit;
        }
        o.setMatrixAt(count, matrix);
        if (o.instanceColor && count !== i)
          o.instanceColor.copyAt(count, o.instanceColor, i);
        count++;
      }
      o.count = count;
      o.instanceMatrix.needsUpdate = true;
      o.computeBoundingSphere();
    });
  }
  // Roads were laid against the pre-carve height function in metres.
  for (const layer of [atlas.roads, atlas.travelPaths])
    layer.traverse((o) => {
      const p = o.geometry?.attributes.position;
      if (!p || o.isInstancedMesh) return;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) / unit,
          z = p.getZ(i) / unit;
        p.setY(
          i,
          p.getY(i) + unit * (terrain.height(x, z) - terrain.base(x, z)),
        );
      }
      p.needsUpdate = true;
    });
}
export async function storyGround(engine, docs, renderer) {
  const samples = takeSurvey();
  const recipe = engine.n.sequence.prepare(docs.valley);
  const regions = [];
  for (let chapter = 0; chapter < 12; chapter++) {
    regions.push(await engine.n.campaign.ridingGround({ chapter }));
    if (chapter % 3 === 2) await new Promise((r) => requestAnimationFrame(r));
  }
  const { raw, atlas } = originalSurvey(renderer, await samples);
  await new Promise(r=>requestAnimationFrame(r));
  const unit = regions[0].sites[1].land.unit;
  const { rivers, lakes } = atlas.water.userData;
  const wet = waterways([...rivers, ...lakes], unit);
  const excluded = atlas.regions.map(({ center: [x, z] }) => ({
    x: (x * atlas.scale) / unit,
    z: (z * atlas.scale) / unit,
    r: 2.35,
  }));
  const anchors = anchorsFor(regions, unit);
  const {
    plan: { slots, spec },
  } = await recipe.run({
    anchors: { sites: anchors, excluded: [...excluded, ...wet.excluded] },
  });
  if (spec.unit !== unit || spec.span !== atlas.size)
    throw Error("Survey units disagree");
  const perChapter = regions.map(() => []);
  anchors.forEach((a, i) => (perChapter[a.chapter][a.i] = slots[i]));
  const maps = regions.map((_, i) => mapFor(i));
  regions.forEach((r, i) => prepareDistrict(r, maps[i], perChapter[i], spec));
  const sites = regions.flatMap((r) => r.sites);
  const material = landMaterials(unit, atlas.terrain.material);
  const terrain = await streamSurvey(
    atlas.terrain.geometry,
    sites,
    spec,
    material.soil,
  );
  const bridges = raw.getObjectByName(
    "corrected-water-bridge-crossings",
  ).children;
  terrain.limit = spec.span / 2 / unit - 0.5;
  terrain.water = wet.water;
  terrain.deck = (x, z) => {
    for (const b of bridges) {
      const a = x * unit - b.position.x,
        d = z * unit - b.position.z;
      const c = Math.cos(b.rotation.y),
        s = Math.sin(b.rotation.y);
      const { width, depth } = b.children[0].geometry.parameters;
      if (
        Math.abs(a * c - d * s) < width * 0.5 &&
        Math.abs(a * s + d * c) < depth * 0.5
      )
        return (b.position.y + 8) / unit;
    }
    return null;
  };
  groundInstances(atlas, terrain, sites, unit);
  const scene = new T.Scene(),
    landscape = new T.Group();
  landscape.scale.setScalar(1 / unit);
  scene.fog = raw.fog;
  scene.fog.density *= unit;
  scene.background = new T.Color("#94afae");
  for (const child of [...raw.children]) {
    if (child.isLight) {
      child.position.multiplyScalar(1 / unit);
      scene.add(child);
    } else landscape.add(child);
  }
  scene.add(landscape, terrain.patches);
  const seaLevel=coastline(scene,terrain,material.water,spec,atlas.terrain.geometry.parameters.widthSegments);
  const sun = atlas.sun;
  scene.add(sun.target);
  Object.assign(sun.shadow.camera, {
    left: -23,
    right: 23,
    top: 23,
    bottom: -23,
    near: 0.1,
    far: 165,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.autoUpdate = false;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.normalBias = 0.016;
  atlas.terrain.visible =
    atlas.battleMarkers.visible =
    atlas.provinceForceMarkers.visible =
      false;
  atlas.borders.visible = atlas.regionSelection.visible = false;
  for (const body of [...rivers, ...lakes]) body.material = material.water;
  const cull=visibleBatches([atlas.treeLines,atlas.farmsteads,atlas.villageClusters,atlas.rockOutcrops,atlas.environmentDressing]);
  const districts=[];
  for (let i=0;i<regions.length;i++){
    districts.push(roadsFor(regions[i],maps[i],terrain));
    if(i%4===3)await new Promise(r=>requestAnimationFrame(r));
  }
  scene.add(...districts.map((d) => d.group));
  const districtsAt = new Map();
  function index(x, z) {
    const key = Math.floor(x / 8) + 256 * Math.floor(z / 8);
    let candidates = districtsAt.get(key);
    if (!candidates) {
      const center = {
        x: Math.floor(x / 8) * 8 + 4,
        z: Math.floor(z / 8) * 8 + 4,
      };
      const closest = nearest(sites, center);
      const bound = Math.hypot(closest.x - center.x, closest.z - center.z) + 12;
      candidates = sites.filter(
        (p) => Math.hypot(p.x - center.x, p.z - center.z) <= bound,
      );
      districtsAt.set(key, candidates);
    }
    return nearest(candidates, { x, z }).chapter;
  }
  const height = (x, z) => districts[index(x, z)].floor(x, z);
  const blocked = (x, z) => districts[index(x, z)].blocked(x, z);
  const regionsById = new Map(regions.map((r) => [r.frame.id, r]));
  const stream = { regions: regionsById, here: (x, z) => regions[index(x, z)] };
  const eye = { position: new T.Vector3() };
  let last = -1;
  const stats = {
    size: spec.span,
    seaLevel,
    sourceVertices: atlas.terrain.geometry.attributes.position.count,
    vertices: terrain.vertices,
    triangles: terrain.triangles,
    chunks: terrain.patches.children.length,
    rivers: rivers.length,
    lakes: lakes.length,
    bridges: bridges.length,
    temples: raw.userData.templeTerrainCarveCount,
    regions: atlas.regions.length,
    paths: atlas.paths.length,
    chapters: regions.length,
    fields: sites.filter((p) => p.land).length,
    tradeRoads: regions.reduce((sum, r) => sum + r.routes.length, 0),
    relocated: slots.filter((s) => s.shift > 0).length,
  };
  return {
    spec,
    climate:material.region,
    scene,
    sun,
    atlas,
    regions,
    sites,
    height,
    blocked,
    stream,
    stats,
    limit: terrain.limit,
    update(camera, focus, now, low) {
      cull(camera);
      const time = now * 0.001;
      material.time.value = time;
      eye.position.copy(camera.position).multiplyScalar(unit);
      atlas.sky.position.copy(eye.position);
      if (last < 0 || Math.abs(time - last) > (low ? 0.24 : 0.095)) {
        // Only the legacy entry displaces the water vertices. The campaign
        // keeps the clamped banks stable while the node material animates.
        atlas.animateWorld(eye, time, Math.min(0.2, Math.abs(time - last)), false);
        last = time;
      }
      const x = focus.x,
        z = focus.z;
      const range = camera.position.distanceTo(focus);
      const district = this.riding ? index(x, z) : this.chapter;
      for (let i = 0; i < districts.length; i++) {
        const d = districts[i];
        d.group.visible = i === district;
        if (d.group.visible) d.zoom(range);
      }
      for (const node of terrain.patches.children) {
        const bounds = node.geometry.boundingSphere;
        node.userData.detail(
          bounds.center.distanceTo(camera.position) <
            bounds.radius + (low ? 23 : 42) ||
            (range < 34 && bounds.center.distanceTo(focus) < bounds.radius + 8),
          bounds.center.distanceTo(camera.position)>bounds.radius+(low?66:112),
        );
      }
      atlas.mist.visible = atlas.highMist.visible = range > 12;
      atlas.regionSelection.visible = range > 14 && !!this.hover;
      for (const layer of [atlas.mist, atlas.highMist])
        for (const [i, v] of layer.children.entries())
          v.visible = !low || i % 3 === 0;
    },
    highlight(id) {
      if (id === this.hover) return;
      this.hover = id;
      atlas.highlight(id);
      for (const obj of atlas.regionSelection.children)
        obj.visible = obj.userData.regionId === id;
    },
    originalPlace(x, z) {
      const r = nearest(
        atlas.regions.map((v) => ({
          id: v.id,
          x: (v.center[0] * atlas.scale) / unit,
          z: (v.center[1] * atlas.scale) / unit,
        })),
        { x, z },
      );
      return Math.hypot(x - r.x, z - r.z) < 21 ? r.id : null;
    },
  };
}
