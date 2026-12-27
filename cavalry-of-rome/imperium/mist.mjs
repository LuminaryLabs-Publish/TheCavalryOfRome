import * as T from "../vendor/graphics.mjs";
import { weave } from "./ink.mjs";

// Sunlit crest, shaded underside, extinction and prevailing wind.
// The same fronts run through the campaign, the battlefield and the final ride.
const fronts = {
  sun: ["#fff3d4", "#90acb5", 0.62, 0.83],
  mist: ["#f6f7e8", "#83afb8", 0.81, 0.61],
  rain: ["#e0ecef", "#7b99aa", 0.71, 1.22],
  snow: ["#fffdfa", "#adc7e4", 0.79, 1.09],
  dust: ["#ffe5af", "#c5976e", 0.66, 1.45],
};

// A strip follows the valley in world space. Depth testing lets nearer hills,
// trees and riders interrupt the flow. Emit the strips in back-to-front order.
const divisions = 48;
function banks(seed, rows, material) {
  const positions = [],
    uv = [],
    samples = [],
    indices = [];
  for (const [cx, z, halfWidth, altitude, thickness, density] of rows) {
    const first = positions.length / 3;
    const phase = seed * 2.4 + z * 1.37;
    for (let i = 0; i <= divisions; i++) {
      const u = i / divisions;
      const x = cx + (2 * u - 1) * halfWidth;
      const bend = Math.sin(phase + u * 11);
      const shelf =
        altitude + thickness * (0.12 * bend + 0.057 * Math.sin(u * 22 + phase));
      for (let j = 0; j <= 1; j++) {
        const y = shelf + (j - 0.5) * thickness;
        positions.push(x, y, z - thickness * (0.17 * bend + 0.08 * j));
        uv.push(u, j);
        // Irregular world anchors keep adjacent banks out of phase.
        const grain = z > 0 ? 1 : z > -8 ? 0.81 : 0.66;
        samples.push(
          x * 0.052 * grain + phase,
          y * 0.134 * grain - phase * 0.37,
          density,
        );
      }
      if (i === divisions) break;
      const a = first + i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("mistSample", new T.Float32BufferAttribute(samples, 3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, material);
}

export function rollingMist(parent, g, map) {
  const [light, shade, density, speed] = fronts[map.weather] ?? fronts.sun;
  const coastal = g.biome === "coast";
  const dry = g.biome === "ochre" || g.biome === "desert";
  const lift = g.biome === "alpine" ? 0.43 : dry ? -0.24 : 0;
  const wind =
    speed * (coastal ? 1.25 : 1) * (1 + 0.13 * Math.sin(g.seed * 12.31));
  // Reuse the tileable, mip-filtered octave pack used by the surface shaders.
  const field = weave(256, 7391 + g.seed);
  field.anisotropy = 1;
  const material = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  material.addEventListener("dispose", () => field.dispose());
  const drift = T.uniform(new T.Vector2());
  const opacity = T.uniform(0);
  const st = T.attribute("mistSample", "vec3");
  const uv = T.uv();
  // Faster eddies shear and lift the windward edge. Integer drift multipliers
  // let the phase wrap without discontinuities even in a long campaign.
  const broad = T.texture(field, st.xy.add(drift)).b.sub(0.5);
  const curl = T.texture(
    field,
    st.xy.mul(2.7).add(drift.mul(2)).add(broad.mul(0.21)),
  ).b.sub(0.5);
  const detail = T.texture(
    field,
    st.xy.mul(5.6).add(drift.mul(7)).add(curl.mul(0.14)),
  ).b.sub(0.5);
  const billow = broad.mul(1.38).add(curl.mul(0.63)).add(detail.mul(0.19));
  const t = uv.y.sub(0.46).sub(curl.mul(0.17));
  const vapor = billow.add(0.38).sub(t.mul(t).mul(3.68));
  const soft = vapor.fwidth().mul(0.57).add(0.23);
  const depth = T.smoothstep(soft.negate(), soft.add(0.44), vapor);
  const border = T.smoothstep(0, 0.14, uv).mul(
    T.smoothstep(0, 0.14, uv.oneMinus()),
  );
  material.opacityNode = border.x
    .mul(border.y)
    .mul(depth)
    .mul(st.z)
    .mul(opacity);
  material.colorNode = T.mix(
    T.vec3(new T.Color(shade)),
    T.vec3(new T.Color(light)),
    uv.y.add(0.09).add(curl.mul(0.42)).clamp(),
  );
  // The inner banks sit below the camera on the ridge. Keep them out
  // of the tactical projection and leave the entire playable hex radius clear.
  const outer = banks(
    g.seed,
    [
      [0, -24, 40, 4.33 + lift, 6.5, 0.48],
      [0, -13, 32, 2.38 + lift, 4.9, 0.55],
      [-8, -8.6, 14, 1.33 + lift, 2.73, 0.54],
      [9, -7.4, 12, 1.08 + lift, 2.5, 0.47],
      [0, -4.43, 15, 1.13 + lift, 2.88, 0.67],
    ],
    material,
  );
  const inner = banks(
    g.seed,
    [
      [0, -0.45, 23, 1.69 + lift, 3.29, 0.74],
      [0, 4.7, 16, 2.22 + lift, 2.45, 0.93],
      [-2, 6.43, 14, 2.52 + lift, 1.84, 0.82],
    ],
    material,
  );
  outer.renderOrder = 1;
  inner.renderOrder = 2;
  parent.add(outer, inner);
  return (now, cinema, low) => {
    const seconds = now * 0.001;
    const gust = Math.sin(seconds * 0.61);
    drift.value.set(
      -(seconds * wind * 0.019 + gust * 0.009) % 1,
      0.029 * Math.sin(seconds * 0.35) + 0.007 * gust,
    );
    inner.visible = cinema;
    opacity.value = density * (cinema ? 1 : 0.37);
    const strip = divisions * 6;
    // In low detail keep the layers closest to each camera and skip those
    // outside the map view. The two farthest banks remain beyond the playable hexes.
    const tactical = !cinema && g.battle;
    outer.geometry.setDrawRange(
      low && !cinema && !tactical ? 2 * strip : 0,
      strip * (tactical ? 2 : low ? 3 : 5),
    );
    inner.geometry.setDrawRange(0, strip * (low ? 2 : 3));
  };
}
