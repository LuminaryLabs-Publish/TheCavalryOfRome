// Portable scene data. Geometry, transforms and material identities are shared by
// the Nexus registry, the 3D adapter and the headless asset checks.
import {
  createObjectDescriptor,
  createMaterialDescriptor,
  describeSceneLights,
  terrainGeometry,
} from "../vendor/runtime.mjs";

export const thresholds = Object.freeze([
  0.055, 0.18, 0.32, 0.46, 0.6, 0.74, 0.89,
]);
export const kitResolution = 1024;
function partTransform(p) {
  const [x, y, z] = [p.rx, p.ry, p.rz].map((a) => Math.sin(a / 2));
  const [a, b, c] = [p.rx, p.ry, p.rz].map((a) => Math.cos(a / 2));
  return {
    position: [p.x, p.y, p.z],
    scale: [p.w, p.h, p.d],
    rotation: [
      x * b * c + a * y * z,
      a * y * c - x * b * z,
      a * b * z + x * y * c,
      a * b * c - x * y * z,
    ],
  };
}

export function library({ towns, armies, wilds }) {
  const objects = {};
  for (const [family, recipes] of Object.entries({ towns, armies, wilds })) {
    for (const [id, recipe] of Object.entries(recipes)) {
      const min = [Infinity, Infinity, Infinity],
        max = [-Infinity, -Infinity, -Infinity];
      const parts = recipe.map((p, i) => {
        const transform = partTransform(p);
        const [x, y, z, w] = transform.rotation;
        const axes = [
          [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
          [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ];
        for (let k = 0; k < 3; k++) {
          const extent = axes[k].reduce(
            (s, v, j) => s + Math.abs(v * transform.scale[j]) * 0.5,
            0,
          );
          min[k] = Math.min(min[k], transform.position[k] - extent);
          max[k] = Math.max(max[k], transform.position[k] + extent);
        }
        const metal = [
          "#bd7832",
          "#ffcc56",
          "#586269",
          "#c79a58",
          "#687a88",
          "#e8b865",
        ].includes(p.c);
        return {
          id: id + "-" + i,
          kind: p.shape,
          metadata: {
            rig: p.rig || "",
            pivot: p.pivot || [p.x, p.y, p.z],
            detail: p.detail || 0,
            finish: p.finish || (metal ? "metal" : "paint"),
          },
          transform,
          geometry: p.shape,
          material: { id: metal ? "metal" : "paint", metadata: { tint: p.c } },
        };
      });
      objects[id] = createObjectDescriptor({
        id,
        objectType: family,
        parts,
        bounds: { min, max },
        pivot: [0, 0, 0],
        groundAnchor: [0, 0, 0],
        lifecycle: { status: "prepared" },
      });
    }
  }
  return { objects };
}

export function climateRig({ request: { map, battle } }) {
  const cold = map.weather === "rain" || map.weather === "snow",
    dust = map.weather === "dust",
    mist = cold || dust || map.weather === "mist";
  const lights = describeSceneLights([
    {
      id: "sun",
      kind: "directional",
      color: cold ? "#e1e9ff" : dust ? "#ffcf95" : "#ffe2af",
      intensity: mist ? 2.67 : 3.26,
      position: [map.id % 2 ? 7 : -8, cold ? 16 : 12, battle ? 6 : 5],
      castsShadow: true,
    },
    {
      id: "sky",
      kind: "hemisphere",
      color: cold ? "#e3eeff" : "#fff6e2",
      metadata: { ground: dust ? "#aa7863" : "#8895ab" },
      intensity: mist ? 1.59 : 1.68,
    },
    {
      id: "rim",
      kind: "directional",
      color: cold ? "#b7f0ff" : "#ffe7c1",
      intensity: 0.38,
      position: [4, 5, -9],
    },
  ]);
  const make = (id, roughness, metalness, texture, repeat, depth) =>
    createMaterialDescriptor({
      id,
      roughness,
      metalness,
      depthWrite: true,
      ...(texture && {
        textures: { normal: texture + "-n", roughness: texture + "-r" },
        textureResolution: kitResolution,
        metadata: {
          shading: "toon",
          bands: thresholds.length + 1,
          thresholds,
          heroResolution: 2048,
          grainAnchor: id === "soil" ? "world" : "uv",
          ink: id !== "sea" && id !== "soil",
        },
        uv: { scale: repeat },
        normalScale: depth,
      }),
    });
  const materials = {
    soil: make("soil", cold ? 0.76 : 0.97, 0, "limestone", [8, 7], 0.32),
    sea: make("sea", 0.42, 0.16, "swell", [6, 5], 0.43),
    paint: make("paint", 0.86, 0, "limestone", [1, 1], 0.14),
    metal: make("metal", 0.39, 0.47, "hammered", [1, 1], 0.22),
  };
  return {
    rig: {
      lights,
      materials,
      fog: mist ? 0.016 : 0.008,
      fogTint: dust ? "#f7c08e" : "#adcaca",
    },
  };
}

// Circular sampling and integer harmonics keep the edges of each tile seamless.
// Linear RGB tangent normals and an independent green roughness channel.
export function tile(family, n = kitResolution) {
  const wave = family === "swell",
    metal = family === "hammered";
  const heights = new Float32Array(n * n),
    normal = new Uint8Array(n * n * 4),
    roughness = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i * 2 * Math.PI) / n,
        z = (j * 2 * Math.PI) / n;
      let h = 0;
      for (let k = 1; k <= 8; k++) {
        const f = wave ? k * 3 : k * k;
        h +=
          (Math.sin(
            x * (wave ? k : f) +
              z * (wave ? f : 1 - k) +
              1.7 * Math.cos(z * (k + 1) - x),
          ) *
            Math.cos(x * k - z * (wave ? 1 : k * 2)) *
            0.55) /
          k;
      }
      heights[j * n + i] = metal ? Math.abs(h) : h;
    }
  const at = (i, j) => heights[((j + n) % n) * n + ((i + n) % n)];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = at(i - 1, j) - at(i + 1, j),
        dy = at(i, j - 1) - at(i, j + 1),
        dz = wave ? 0.61 : 0.34;
      const l = 127 / Math.hypot(dx, dy, dz),
        k = (j * n + i) * 4;
      normal.set([128 + l * dx, 128 + l * dy, 128 + l * dz, 255], k);
      const value = Math.max(130, Math.min(255, 218 + at(i, j) * 67));
      roughness.set([value, value, value, 255], k);
    }
  return { normal, roughness };
}

export function reliefGrid(g, height, segments) {
  const n = segments + 1,
    spacing = 34 / segments,
    heights = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      heights.push(height(g, i * spacing - 17, (j * 29) / segments - 14.5));
  const grid = terrainGeometry({
    id: "relief-" + g.seed,
    columns: n,
    rows: n,
    heights,
    spacing,
  });
  const uv = [];
  for (let i = 0; i < grid.positions.length; i += 3) {
    const p = grid.positions;
    uv.push(p[i] / 34, 1 - p[i + 2] / 34);
    p[i] -= 17;
    p[i + 2] = (p[i + 2] * 29) / 34 - 14.5;
  }
  return { positions: grid.positions, indices: grid.indices, uv };
}
