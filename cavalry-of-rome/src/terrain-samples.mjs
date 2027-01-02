// Shared by the original landscape, the campaign and the optional worker.
// Match PlaneGeometry's grid and Float32 positions before evaluating heights.
export const WORLD_SIZE = 18000;
export const TERRAIN_SEGMENTS = 520;
export function terrainHeight(x, z) {
  const ridge = Math.sin(x * 0.0038) * 62 + Math.cos(z * 0.0031) * 58;
  const farHills = Math.sin((x + z) * 0.00165) * 150;
  const fineFold =
    Math.sin(x * 0.011 + z * 0.0045) * 19 +
    Math.cos(z * 0.009 - x * 0.0032) * 16;
  const crag = Math.sin((x - z) * 0.018) * Math.cos((x + z) * 0.0085) * 11;
  const foothillRibs =
    Math.sin(x * 0.026 + z * 0.013) * Math.sin(z * 0.017 - x * 0.006) * 9;
  const erodedCuts = -18 * Math.max(0, Math.sin(x * 0.0065 + z * 0.013)) ** 2;
  const terrace = Math.sin((ridge + farHills) * 0.18 + x * 0.002) * 5.5;
  const valley = -165 * Math.exp(-((x + 215) ** 2) / 460000);
  const riverCut =
    -74 * Math.exp(-((x + 205 + Math.sin(z * 0.0018) * 220) ** 2) / 115000);
  const roadShelf = -18 * Math.exp(-(x ** 2) / 850000);
  return (
    ridge +
    farHills +
    fineFold +
    crag +
    foothillRibs +
    erodedCuts +
    terrace +
    valley +
    riverCut +
    roadShelf
  );
}

export function biomeSlope(x, z) {
  return (
    Math.abs(terrainHeight(x + 42, z) - terrainHeight(x - 42, z)) +
    Math.abs(terrainHeight(x, z + 42) - terrainHeight(x, z - 42))
  );
}

export function sampleValley() {
  const n = TERRAIN_SEGMENTS,
    step = WORLD_SIZE / n;
  const heights = new Float32Array((n + 1) ** 2);
  // The original biome pass applies double precision slopes before the final
  // Float32 colour write. Rounding the slopes here changes the original survey.
  const slopes = new Float64Array(heights.length);
  let k = 0;
  for (let j = 0; j <= n; j++) {
    const z = Math.fround(j * step - WORLD_SIZE / 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.fround(i * step - WORLD_SIZE / 2);
      heights[k] = terrainHeight(x, z);
      slopes[k++] = biomeSlope(x, z);
    }
  }
  return { heights, slopes };
}
