// Keep the survey's vertex pigments, heights and original metre scale. Bake
// four octaves of tileable value noise once instead of folding the same
// vectors in both water and land shaders at every pixel.
import {
  MeshBasicNodeMaterial,
  DoubleSide,
  Fn,
  attribute,
  cameraPosition,
  mix,
  normalGeometry,
  positionWorld,
  smoothstep,
  sRGBTransferEOTF,
  uniform,
  vec2,
  vec3,
  DataTexture,
  RepeatWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  texture,
  Color,
} from "../vendor/graphics.mjs";

function grainAtlas() {
  const side = 256,
    pixels = new Uint8Array(side * side * 4);
  let seed = 14737;
  const lattice = Float32Array.from({ length: side * side }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const lerp = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  function sample(x, z, n) {
    const a = (x * n) / side,
      b = (z * n) / side,
      i = a | 0,
      j = b | 0;
    const at = (dx, dz) => lattice[((i + dx) % n) + side * ((j + dz) % n)];
    return lerp(
      lerp(at(0, 0), at(1, 0), a - i),
      lerp(at(0, 1), at(1, 1), a - i),
      b - j,
    );
  }
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const k = j * side + i;
      pixels[4 * k] =
        255 *
        (sample(i, j, 5) * 0.49 +
          sample(i, j, 13) * 0.28 +
          sample(i, j, 33) * 0.16 +
          sample(i, j, 82) * 0.07);
      pixels[4 * k + 1] =
        255 *
        (sample(i, j, 12) * 0.45 +
          sample(i, j, 34) * 0.32 +
          sample(i, j, 86) * 0.23);
      pixels[4 * k + 2] = 255 * lattice[k];
      pixels[4 * k + 3] = 255;
    }
  const tex = new DataTexture(pixels, side, side);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
export function landMaterials(unit, legacy) {
  const time = uniform(0),
    climate = uniform(new Color(0.81, 0.76, 0.51)),
    snow = uniform(0);
  const noise = grainAtlas(),
    flat = () => new MeshBasicNodeMaterial({ fog: false, toneMapped: false });
  const soil = flat(),
    water = flat();
  soil.addEventListener("dispose", () => noise.dispose());
  soil.colorNode = Fn(() => {
    const p = positionWorld.mul(unit).toVar(),
      n = normalGeometry.normalize().toVar();
    const view = cameraPosition.sub(positionWorld),
      dist = view.length();
    const a = texture(noise, p.xz.mul(0.00121)).toVar();
    const b = texture(noise, p.xz.mul(0.007).add(p.yy.mul(0.002))).toVar();
    const sun = n.dot(vec3(-0.51, 0.72, 0.47).normalize()).max(0);
    const slope = n.y.oneMinus().saturate();
    const ridge = smoothstep(0.12, 0.48, slope.add(b.g.sub(0.49).mul(0.18)));
    const high = smoothstep(180, 610, p.y.add(a.r.mul(100)));
    const valley = mix(
      vec3(0.25, 0.365, 0.2),
      climate,
      a.r.mul(0.9).add(b.g.sub(0.49).mul(0.28)).saturate(),
    );
    let c = mix(attribute("color", "vec3"), valley, 0.56);
    c = mix(c, vec3(0.66, 0.55, 0.41), smoothstep(0.53, 0.86, a.g).mul(0.26));
    c = mix(
      c,
      mix(vec3(0.335, 0.347, 0.313), vec3(0.755, 0.685, 0.534), b.r),
      ridge.mul(0.78),
    );
    c = mix(
      c,
      vec3(0.915, 0.913, 0.842),
      smoothstep(0.6, 0.91, high.add(snow).add(a.g.sub(0.52).mul(0.34)))
        .mul(n.y.max(0.25))
        .mul(0.9),
    );
    const occlusion = a.g.mul(0.29).add(0.88);
    const ambient = vec3(0.49, 0.56, 0.57).mul(n.y.mul(0.27).add(0.72));
    const illumination = ambient.add(vec3(1, 0.895, 0.72).mul(sun.mul(0.74)));
    const cloud = smoothstep(
      0.46,
      0.74,
      texture(noise, p.xz.mul(0.00031).add(time.mul(0.00073))).r,
    );
    c = c
      .mul(illumination)
      .mul(occlusion)
      .mul(cloud.mul(-0.16).add(1.05))
      .add(b.b.sub(0.5).mul(0.054))
      .add(b.g.sub(0.5).mul(0.087));
    const lightRim = view.normalize().dot(n).saturate().oneMinus().pow(2);
    c = c.add(vec3(0.141, 0.112, 0.071).mul(lightRim).mul(high));
    const near = smoothstep(2, 48, dist).oneMinus();
    c = c.add(vec3(0.057, 0.054, 0.035).mul(near));
    const haze = smoothstep(30, 210, dist).mul(0.70);
    return sRGBTransferEOTF(mix(c, vec3(0.708, 0.789, 0.791), haze).saturate());
  })();
  water.side = DoubleSide;
  water.colorNode = Fn(() => {
    const p = positionWorld,
      v = cameraPosition.sub(p);
    const t = time.mul(0.017);
    const ripple = texture(
      noise,
      p.xz.mul(vec2(0.053, 0.121)).add(vec2(t, t.mul(0.6))),
    ).g;
    const chop = texture(
      noise,
      p.zx.mul(vec2(0.29, 0.095)).sub(vec2(t.mul(1.3), t)),
    ).r;
    const swell = texture(noise, p.xz.mul(0.043).add(t.mul(0.16))).r;
    const rim = v.normalize().y.abs().oneMinus().pow(2);
    const glint = smoothstep(0.645, 0.83, chop.mul(0.64).add(ripple.mul(0.36)));
    const base = mix(
      vec3(0.089, 0.311, 0.363),
      vec3(0.302, 0.692, 0.636),
      swell,
    );
    let c = base
      .add(chop.sub(0.5).mul(0.079))
      .add(vec3(0.62, 0.6, 0.48).mul(glint));
    c = mix(c, vec3(0.757, 0.84, 0.829), rim.mul(0.39));
    const distant = smoothstep(50, 237, v.length()).mul(0.6);
    return sRGBTransferEOTF(
      mix(c, vec3(0.715, 0.797, 0.809), distant).saturate(),
    );
  })();
  return {
    soil,
    water,
    time,
    region(profile) {
      if (!profile) return;
      climate.value.setHex(profile.hue, "srgb-linear");
      snow.value = profile.field === "alpine" ? 0.42 : 0;
    },
  };
}
