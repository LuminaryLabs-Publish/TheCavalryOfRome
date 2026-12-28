// Verify the finished Nexus heightfield at every contested site, including
// provinces the shortest campaign path skips. Coordinates are in world units.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngine } from "../cavalry-of-rome/vendor/runtime.mjs";
import { artOps, groundContact } from "../cavalry-of-rome/imperium/atelier.mjs";
import { mapFor, encounter } from "../cavalry-of-rome/imperium/war.mjs";

import {landscapeOp} from "../cavalry-of-rome/imperium/landscape.mjs";
import {logisticsOps} from "../cavalry-of-rome/imperium/logistics.mjs";
const sequence = createEngine({sequence:{operations:[landscapeOp,...logisticsOps]}}).n.sequence;
const load=name=>sequence.prepare(JSON.parse(readFileSync(new URL("../cavalry-of-rome/imperium/"+name+".nexus",import.meta.url))));
const sample=load("landscape"), routes=load("routes");
const scenery = createEngine({
  sequence: { operations: artOps },
}).n.sequence.prepare(
  JSON.parse(
    readFileSync(
      new URL("../cavalry-of-rome/imperium/scenery.nexus", import.meta.url),
    ),
  ),
);
const summary = { sites: 0, cells: 0, corners: 0, maxGap: 0, worst: null };
const failures = [];
for (let chapter = 0; chapter < 12; chapter++) {
  const map = mapFor(chapter);
  for (let target = 1; target <= 10; target++) {
    const { board } = encounter({ chapter, target, roster: [], stance: 0 });
    const {land}=await sample.run({request:{chapter,target,features:board.featureCells}});
    const {route}=await routes.run({request:{land}});
    assert.equal(route.reachable,61-board.blockedCells.length);
    assert.ok(new Set(land.cells.map(p=>p.h.toFixed(4))).size>10);
    const { ground, placements } = await scenery.run({
      request: { map, battle: { target, land, features: board.featureCells } },
    });
    const site = map.sites[target].name;
    assert.equal(ground.chart.site, site);
    assert.equal(ground.chart.cells.length, 61);
    assert.ok(ground.chart.settlements.length > 0);
    summary.sites++;
    for (const { xy,q,r,type } of ground.chart.cells) {
      const cell=land.cells[land.index[(r+4)*9+q+4]];
      const contact=groundContact(ground,...xy);
      assert.ok(Number.isFinite(contact));
      if(type!=="river") assert.ok(Math.abs(contact-cell.h)<0.0001, site);
      else assert.ok(contact<.065,site+" riverbed");
      summary.cells++;
    }
    for (const { x, z, model, scale, y } of ground.chart.settlements) {
      assert.ok(
        placements.some((p) => p.x === x && p.z === z && p.model === model),
        site,
      );
      for (const dx of [-0.47, 0.47]) {
        for (const dz of [-0.47, 0.47]) {
          const h = groundContact(ground, x + scale * dx, z + scale * dz);
          const gap = Math.abs(h - y);
          assert.ok(Number.isFinite(gap), site);
          summary.corners++;
          if (gap > summary.maxGap) {
            summary.maxGap = gap;
            summary.worst = { site, model, dx, dz };
          }
          if (gap >= 0.025) failures.push({ site, model, gap, x, z, dx, dz });
        }
      }
    }
  }
}
console.log(JSON.stringify(summary));
assert.equal(summary.sites, 120);
assert.equal(summary.cells, 7320);
assert.deepEqual(failures, []);
