import { Matrix4, Sphere, Vector3 } from "../vendor/graphics.mjs";

// The original forest and farmstead draw calls span the whole valley. Keep
// each material in a single draw, but only instance cells seen by this eye.
// The source matrices and material colours never depend on visit order.
export function visibleBatches(layers) {
  const groups = [],
    matrix = new Matrix4(),
    bounds = new Sphere(),
    p = new Vector3();
  for (const layer of layers) {
    layer.updateWorldMatrix(true, true);
    layer.traverse((mesh) => {
      if (
        !mesh.isInstancedMesh ||
        mesh.count < 48 ||
        mesh.instanceColor?.isInterleavedBufferAttribute
      )
        return;
      const bins = new Map();
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        bounds
          .copy(mesh.geometry.boundingSphere)
          .applyMatrix4(matrix)
          .applyMatrix4(mesh.matrixWorld);
        const { x, z } = bounds.center,
          key = Math.floor(x / 12) + 1024 * Math.floor(z / 12);
        if (!bins.has(key))
          bins.set(key, { sphere: bounds.clone(), ids: [], inView: false });
        const bin = bins.get(key);
        bin.sphere.union(bounds);
        bin.ids.push(i);
      }
      const attrs = [mesh.instanceMatrix, mesh.instanceColor].filter(Boolean);
      const parts = Array.from(bins.values(), ({ sphere, ids }) => ({
        sphere,
        count: ids.length,
        shown: false,
        data: attrs.map(({ array, itemSize: n }) => {
          const block = new array.constructor(ids.length * n);
          ids.forEach((i, k) =>
            block.set(array.subarray(i * n, (i + 1) * n), k * n),
          );
          return block;
        }),
      }));
      groups.push({ mesh, parts, attrs, first: true });
    });
  }
  const prev = new Matrix4(),
    vp = new Matrix4();
  return (camera) => {
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (vp.equals(prev)) return;
    prev.copy(vp);
    const dx = 1 / camera.projectionMatrix.elements[0],
      dy = 1 / camera.projectionMatrix.elements[5];
    const sx = Math.hypot(1, dx),
      sy = Math.hypot(1, dy);
    for (const group of groups) {
      const { mesh, parts, attrs } = group;
      let changed = group.first;
      for (const part of parts) {
        const r = part.sphere.radius + 2;
        p.copy(part.sphere.center).applyMatrix4(camera.matrixWorldInverse);
        const shown =
          p.z <= r &&
          p.z >= -camera.far - r &&
          Math.abs(p.x) <= r * sx - p.z * dx &&
          Math.abs(p.y) <= r * sy - p.z * dy;
        if (shown !== part.shown) {
          part.shown = shown;
          changed = true;
        }
      }
      if (!changed) continue;
      group.first = false;
      let offset = 0;
      for (const part of parts)
        if (part.shown) {
          for (let j = 0; j < attrs.length; j++)
            attrs[j].array.set(part.data[j], offset * attrs[j].itemSize);
          offset += part.count;
        }
      mesh.count = offset;
      for (const a of attrs) {
        a.clearUpdateRanges();
        if (offset) a.addUpdateRange(0, offset * a.itemSize);
        a.needsUpdate = true;
      }
    }
  };
}
