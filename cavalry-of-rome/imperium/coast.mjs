import * as T from "../vendor/graphics.mjs";

// The original survey and all its shore contacts are immutable. Extend only
// the outer lip into a strand. Use an annulus for the ocean, so no inland
// depression, even one below sea level, can be flooded by the backdrop.
export function coastline(scene, terrain, material, spec, n) {
  const h = spec.span / spec.unit / 2,
    edge = [];
  let sea = -3.7;
  for (let side = 0; side < 4; side++)
    for (let j = 0; j < n; j++) {
      const a = (2 * j) / n - 1;
      const [u, v] = [
        [a, -1],
        [1, a],
        [-a, 1],
        [-1, -a],
      ][side];
      const y = terrain.height(u * h, v * h);
      edge.push([u, v, y]);
      sea = Math.min(sea, y - 0.4);
    }
  const cliff = [],
    tints = [],
    ocean = [],
    waterColors = [],
    band = [],
    indices = [];
  const pi = Math.PI,
    white = new T.Color("#f2ead2"),
    sage = new T.Color("#78854e"),
    sand = new T.Color("#d3b882"),
    rock = new T.Color("#898277"),
    turq = new T.Color("#74bcb0");
  for (let j = 0; j < edge.length; j++) {
    const [u, v, y] = edge[j],
      t = (j / edge.length) * 2 * pi,
      shore =
        h +
        14 +
        4 * Math.sin(t * 19) +
        2.5 * Math.cos(t * 39) +
        1.1 * Math.sin(89 * t),
      spur = 1.1 + 0.8 * Math.sin(t * 12) + 1.4 * Math.cos(t * 10);
    for (const [r, b, c] of [
      [h, y, sage],
      [h + 2, y - 0.24, rock],
      [h + (shore - h) * 0.48, (sea + y) * 0.5 + spur, rock],
      [shore - 1.5, sea + 0.32, sand],
      [shore, sea - 0.014, sand],
    ]) {
      cliff.push(u * r, b, v * r);
      tints.push(c.r, c.g, c.b);
    }
    for (const [r, c] of [
      [shore - 0.11, white],
      [shore + 0.18, turq],
      [shore + 1.5, turq],
    ]) {
      band.push(u * r, sea + 0.019, v * r);
      waterColors.push(c.r, c.g, c.b);
    }
    ocean.push(
      u * (shore - 0.25),
      sea,
      v * (shore - 0.25),
      u * 550,
      sea,
      v * 550,
    );
  }
  function mesh(positions, colors, width, mat) {
    indices.length = 0;
    for (let j = 0; j < edge.length; j++)
      for (let i = 0; i < width - 1; i++) {
        const a = j * width + i,
          b = ((j + 1) % edge.length) * width + i;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    if (colors)
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices.slice());
    if (!mat) {
      geo.computeVertexNormals();
      mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    }
    scene.add(new T.Mesh(geo, mat));
  }
  mesh(cliff, tints, 5);
  mesh(band, waterColors, 3);
  mesh(ocean, null, 2, material);
  return sea;
}
