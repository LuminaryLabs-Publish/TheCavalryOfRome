import * as T from "../vendor/graphics.mjs";
import { landSurface } from "./landscape.mjs";
import { toField } from "./valley-space.mjs";

const sat = (t) => Math.max(0, Math.min(1, t));
const fade = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
export function triangle(a, b, c, d, u, v) {
  return u + v <= 1
    ? a + (b - a) * u + (c - a) * v
    : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

// Retain the carved grid. Subdivide only the squares touched by the tactical
// survey. Each square stores the same diagonal and vertices the GPU receives.
export function surveyMesh(...inputs){
  const build=chunks(...inputs);
  let step;
  do step=build.next(); while(!step.done);
  return step.value;
}
export async function streamSurvey(...inputs){
  const build=chunks(...inputs);
  let start=performance.now();
  for(;;){
    const step=build.next();
    if(step.done)return step.value;
    if(performance.now()-start>12){
      if(globalThis.scheduler?.yield)await scheduler.yield();
      else await new Promise(r=>setTimeout(r,0));
      start=performance.now();
    }
  }
}
function* chunks(geo, sites, spec, material) {
  const { span, unit, reach } = spec,
    n = geo.parameters.widthSegments,
    stride = n + 1;
  const delta = span / unit / n,
    half = span / unit / 2;
  const source = geo.attributes.position.array,
    rgb = geo.attributes.color.array;
  const cells = new Array(n * n),
    patches = new T.Group();
  const index = (t) =>
    Math.max(0, Math.min(n - 1, Math.floor((t + half) / delta)));
  function read(array, i, j, u, v, k) {
    const a = (i + j * stride) * 3 + k,
      c = a + stride * 3;
    return triangle(array[a], array[a + 3], array[c], array[c + 3], u, v);
  }
  function base(x, z) {
    const i = index(x),
      j = index(z);
    return (
      read(
        source,
        i,
        j,
        sat((x + half) / delta - i),
        sat((z + half) / delta - j),
        1,
      ) / unit
    );
  }
  function height(x, z) {
    const i = index(x),
      j = index(z),
      cell = cells[i + n * j];
    if (!cell) return base(x, z);
    const { m, h } = cell;
    const u = sat((x + half) / delta - i) * m,
      v = sat((z + half) / delta - j) * m;
    const a = Math.min(m - 1, Math.floor(u)),
      b = Math.min(m - 1, Math.floor(v));
    const k = a + b * (m + 1);
    return triangle(h[k], h[k + 1], h[k + m + 1], h[k + m + 2], u - a, v - b);
  }
  for (const s of sites) {
    s.base = base(s.x, s.z);
    for (const pad of s.pads) pad.y = base(pad.x, pad.z);
    const r = s.r + 1.5;
    for (let j = index(s.z - r); j <= index(s.z + r); j++)
      for (let i = index(s.x - r); i <= index(s.x + r); i++) {
        if (
          Math.hypot(
            (i + 0.5) * delta - half - s.x,
            (j + 0.5) * delta - half - s.z,
          ) >
          r + delta
        )
          continue;
        const key = i + n * j,
          m = s.scale > 0.9 ? 2 : 4;
        const cell = (cells[key] ??= { m, sites: [] });
        cell.m = Math.max(m, cell.m);
        cell.sites.push(s);
      }
  }
  function carve(s, x, z, y) {
    if (s.land) {
      const [a, b] = toField(s, x, z),
        r = Math.hypot(a, b);
      if (r < reach)
        y +=
          (s.base + (landSurface(s.land, a, b) - 0.26) * s.scale - y) *
          fade((reach - r) / (reach - 7.4));
    }
    for (const pad of s.pads) {
      const d = Math.hypot(pad.x - x, pad.z - z);
      if (d < pad.r + 0.65 * s.scale)
        y +=
          (pad.y - y) * fade((pad.r + 0.65 * s.scale - d) / (0.65 * s.scale));
    }
    return y;
  }
  let triangles = 0,
    vertices = 0;
  const side = 40;
  for (let row = 0; row < n; row += side)
    for (let col = 0; col < n; col += side) {
      const positions = [],
        colors = [],
        indices = [],
        coarse = [],
        cache = new Map();
      for (let j = row; j < Math.min(row + side, n); j++)
        for (let i = col; i < Math.min(col + side, n); i++) {
          const cell = cells[i + j * n],
            m = cell?.m ?? 1;
          if (cell) cell.h = new Float32Array((m + 1) ** 2);
          const keys = [];
          for (let b = 0; b <= m; b++)
            for (let a = 0; a <= m; a++) {
              const u = a / m,
                v = b / m;
              const hash = (i + u) * 4 + (j + v) * 4 * (4 * n + 1);
              let id = cache.get(hash);
              if (id === undefined) {
                const x = (i + u) * delta - half,
                  z = (j + v) * delta - half;
                let y = read(source, i, j, u, v, 1) / unit;
                if (cell) for (const s of cell.sites) y = carve(s, x, z, y);
                id = positions.length / 3;
                cache.set(hash, id);
                positions.push(x, Math.fround(y), z);
                for (let k = 0; k < 3; k++)
                  colors.push(read(rgb, i, j, u, v, k));
              }
              if (cell) cell.h[keys.length] = positions[id * 3 + 1];
              keys.push(id);
              if (a && b) {
                const d = keys.length - 1,
                  c = d - 1,
                  t = d - m - 1;
                indices.push(
                  keys[t - 1],
                  keys[c],
                  keys[t],
                  keys[c],
                  keys[d],
                  keys[t],
                );
              }
            }
          const end = keys.length - 1;
          coarse.push(
            keys[0],
            keys[end - m],
            keys[m],
            keys[end - m],
            keys[end],
            keys[m],
          );
        }
      const chunk = new T.BufferGeometry();
      chunk.setIndex(indices);
      chunk.setAttribute(
        "position",
        new T.Float32BufferAttribute(positions, 3),
      );
      chunk.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      chunk.computeVertexNormals();
      chunk.computeBoundingSphere();
      // The overview uses one quad per source square. Keep the full perimeter
      // of each refined chunk to avoid cracks where detail levels meet.

      const distant = [];
      function append(list, perimeter) {
        for (let i = 0; i < list.length; i += 3) {
          const a = list[i],
            b = list[i + 1],
            c = list[i + 2];
          const x =
            ((positions[a * 3] + positions[b * 3] + positions[c * 3]) / 3 +
              half) /
              delta -
            col;
          const z =
            ((positions[a * 3 + 2] +
              positions[b * 3 + 2] +
              positions[c * 3 + 2]) /
              3 +
              half) /
              delta -
            row;
          if ((x < 1 || z < 1 || x > side - 1 || z > side - 1) === perimeter)
            distant.push(a, b, c);
        }
      }
      append(indices, true);
      append(coarse, false);
      // Use one shared vertex buffer and one immutable index buffer per chunk.
      // A coarser horizon keeps full source vertices on the adjoining
      // perimeter. Use fans on boundary cells to avoid hanging vertices.
      const horizon=[];
      if(n%side===0){
        const key=(i,j)=>cache.get(4*(i+col)+4*(j+row)*(4*n+1));
        for(let j=0;j<side;j+=2)for(let i=0;i<side;i+=2){
          const a=key(i,j),b=key(i,j+2),c=key(i+2,j+2),d=key(i+2,j);
          if(i&&j&&i<side-2&&j<side-2){horizon.push(a,b,d,b,c,d);continue}
          const ring=[a,...(i?[]:[key(i,j+1)]),b,...(j===side-2?[key(i+1,j+2)]:[]),
            c,...(i===side-2?[key(i+2,j+1)]:[]),d,...(j?[]:[key(i+1,j)])];
          for(let k=0;k<ring.length;k++)horizon.push(key(i+1,j+1),ring[k],ring[(k+1)%ring.length]);
        }
      }
      chunk.setIndex(indices.concat(distant,horizon));
      chunk.setDrawRange(0, indices.length);

      vertices += positions.length / 3;
      triangles += indices.length / 3;
      const node = new T.Mesh(chunk, material);
      node.receiveShadow = true;
      const fineCount = indices.length,
        farCount = distant.length;
      let tier=0;
      node.userData.detail = (close,far) =>{
        const next=close?0:far&&horizon.length?2:1;
        if(tier===next)return;
        tier=next;
        if(tier===2)chunk.setDrawRange(fineCount+farCount,horizon.length);
        else chunk.setDrawRange(close?0:fineCount,close?fineCount:farCount);
      };
      patches.add(node);
      yield;
    }
  return { patches, height, base, vertices, triangles };
}

// Index actual water triangles, including the irregular lake margins. Decks
// are handled separately so an army never gets a ford from proximity alone.
export function waterways(bodies, unit) {
  const bins = new Map(),
    exclusion = new Map();
  const key = (x, z) => Math.floor(x) + 1024 * Math.floor(z);
  for (const mesh of bodies) {
    const g = mesh.geometry,
      pos = g.attributes.position,
      ix = g.index?.array;
    const points = Array.from({ length: pos.count }, (_, i) => {
      const x = pos.getX(i) / unit,
        z = pos.getZ(i) / unit,
        y = pos.getY(i) / unit;
      const a = Math.round(x / 1.25),
        b = Math.round(z / 1.25);
      exclusion.set(a + 1024 * b, { x: a * 1.25, z: b * 1.25, r: 1.12 });
      return { x, z, y };
    });
    for (let i = 0; i < (ix?.length ?? pos.count); i += 3) {
      const a = points[ix?.[i] ?? i],
        b = points[ix?.[i + 1] ?? i + 1],
        c = points[ix?.[i + 2] ?? i + 2];
      const det = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
      if (Math.abs(det) < 1e-9) continue;
      const tri = { a, b, c, det };
      for (
        let x = Math.floor(Math.min(a.x, b.x, c.x));
        x <= Math.max(a.x, b.x, c.x);
        x++
      )
        for (
          let z = Math.floor(Math.min(a.z, b.z, c.z));
          z <= Math.max(a.z, b.z, c.z);
          z++
        ) {
          const k = key(x, z);
          if (!bins.has(k)) bins.set(k, []);
          bins.get(k).push(tri);
        }
    }
  }
  return {
    excluded: [...exclusion.values()],
    water(x, z) {
      const list = bins.get(key(x, z));
      if (list)
        for (const { a, b, c, det } of list) {
          const u = ((x - a.x) * (c.z - a.z) - (z - a.z) * (c.x - a.x)) / det;
          const v = ((z - a.z) * (b.x - a.x) - (x - a.x) * (b.z - a.z)) / det;
          if (u >= 0 && v >= 0 && u + v <= 1)
            return a.y + (b.y - a.y) * u + (c.y - a.y) * v;
        }
      return null;
    },
  };
}
