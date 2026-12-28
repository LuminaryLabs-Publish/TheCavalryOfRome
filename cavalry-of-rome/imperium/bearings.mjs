import * as T from "../vendor/graphics.mjs";
// Fixed pools of enamel studs, raised above fields, plinths and bridge decks.
// Preview routes are advisory. They hold no campaign or combat state.
export function bearings(parent, dirty, elevation=()=>0) {
  const pegs = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 0.028, 10),
    new T.MeshBasicMaterial({ toneMapped: false }),
    96,
  );
  pegs.instanceColor = new T.InstancedBufferAttribute(
    new Float32Array(96 * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  pegs.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pegs.frustumCulled = false;
  pegs.count = 0;
  const rim = new T.InstancedMesh(
    pegs.geometry,
    new T.MeshBasicMaterial({ color: 0x492017, toneMapped: false }),
    pegs.instanceMatrix.count,
  );
  rim.instanceMatrix.setUsage(T.DynamicDrawUsage);
  rim.frustumCulled = false;
  rim.count = 0;
  parent.add(pegs, rim);
  const transform = new T.Matrix4(),
    gold = new T.Color("#ffdd79"),
    red = new T.Color("#ff613b");
  return (points = [], hostile = false) => {
    const before = pegs.count;
    rim.count = pegs.count = 0;
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i],
        len = Math.hypot(u - x, v - z);
      for (
        let j = 0, n = Math.max(1, Math.round(len / 0.257));
        j < n && pegs.count < 96;
        j++
      ) {
        const t = j / n;
        if (
          (i === 1 && len * t < 0.67) ||
          (i === points.length - 1 && len * (1 - t) < 0.41)
        )
          continue;
        const r = j % 3 === 0 ? 0.117 : 0.087;
        transform
          .makeScale(r, 1, r)
          .setPosition(
            x + (u - x) * t,
            0.254 + Math.sin(t * Math.PI) * 0.088 + elevation(x+(u-x)*t,z+(v-z)*t),
            z + (v - z) * t,
          );
        pegs.setMatrixAt(pegs.count, transform);
        transform.elements[13] -= 0.035;
        transform.elements[0] = transform.elements[10] = r + 0.036;
        rim.setMatrixAt(rim.count++, transform);
        pegs.setColorAt(pegs.count++, hostile ? red : gold);
      }
    }
    if (pegs.count) {
      rim.instanceMatrix.needsUpdate = true;
      pegs.instanceMatrix.needsUpdate = true;
      pegs.instanceColor.needsUpdate = true;
    }
    if (before || pegs.count) dirty();
  };
}
