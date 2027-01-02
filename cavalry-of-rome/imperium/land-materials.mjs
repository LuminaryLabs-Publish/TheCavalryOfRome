// TSL versions of the survey's two ShaderMaterials. Coordinates and noise stay
// in original metres, even though the campaign moves in 58 m survey steps.
import {
  MeshBasicNodeMaterial,
  DoubleSide,
  Fn,
  attribute,
  cameraPosition,
  float,
  mix,
  normalGeometry,
  positionWorld,
  smoothstep,
  sRGBTransferEOTF,
  uniform,
  uv,
  vec2,
  vec3,
} from "../vendor/graphics.mjs";

const tri = (x) => x.fract().sub(0.5).abs();
function noise(input) {
  let p = input.toVar(),
    base = p.toVar(),
    sum = float(0).toVar();
  for (let i = 1; i <= 5; i++) {
    const d = vec3(
      tri(base.z.add(tri(base.y))),
      tri(base.z.add(tri(base.x))),
      tri(base.y.add(tri(base.x))),
    );
    const q = p.add(d).mul(1.2).toVar();
    p.assign(
      vec3(
        q.x.mul(0.97).add(q.z.mul(0.242)),
        q.y,
        q.z.mul(0.97).sub(q.x.mul(0.242)),
      ),
    );
    sum.addAssign(tri(p.z.add(tri(p.x.add(tri(p.y))))).div(1.2 * 1.5 ** i));
    base.assign(base.mul(2).add(0.18));
  }
  return sum.sub(0.3).max(0).mul(2.5);
}
export function landMaterials(unit, legacy) {
  const time = uniform(0),
    fog = legacy.uniforms.fogDensity.value;
  // The GLSL programs wrote directly to the framebuffer. Decode before the
  // renderer does its final output transform, avoiding a second gamma pass.
  const flat = () =>
    new MeshBasicNodeMaterial({ fog: false, toneMapped: false });
  const soil = flat(),
    water = flat();
  soil.colorNode = Fn(() => {
    const p = positionWorld.mul(unit).toVar(),
      n = normalGeometry.normalize().toVar();
    const view = cameraPosition.sub(positionWorld);
    const h = p.y.add(170).div(430).saturate(),
      slope = n.y.oneMinus().saturate();
    const broad = noise(p.mul(vec3(0.012, 0.04, 0.012))).toVar();
    const fine = noise(
      vec3(p.xz.mul(0.021), p.y.mul(0.018).add(time.mul(0.025))),
    );
    const s = p.x.mul(0.0018).sub(p.z.mul(0.00396)).sin().mul(12).add(33);
    const w = smoothstep(0, 1, p.y.add(broad.mul(16)).add(70).div(s).fract());
    const ridge = smoothstep(0.035, 0.18, w.min(w.oneMinus()));
    const parcel = smoothstep(
      0.78,
      0.96,
      p.x.mul(0.0095).sin().mul(p.z.mul(0.007).sin()),
    );
    const farm = parcel
      .mul(smoothstep(0.08, 0.42, slope).oneMinus())
      .mul(smoothstep(0.24, 0.58, h))
      .mul(smoothstep(0.74, 0.88, h).oneMinus());
    const bit = vec3(p.xzx.mul(0.18).floor())
      .mul(vec3(0.1031, 0.11369, 0.13787))
      .fract()
      .toVar();
    const v = bit.add(bit.dot(bit.yzx.add(19.19)));
    const grain = v.x.add(v.y).mul(v.z).fract().sub(0.5).mul(0.028);
    let c = mix(
      attribute("color", "vec3"),
      vec3(0.2, 0.34, 0.25),
      broad.mul(0.18),
    );
    c = mix(c, vec3(0.66, 0.6, 0.39), farm.mul(0.26));
    c = mix(c, vec3(0.53, 0.48, 0.37), slope.mul(0.24));
    c = mix(c, vec3(0.74, 0.68, 0.52), smoothstep(0.62, 0.94, h).mul(0.24));
    c = c.mul(ridge.mul(0.3).add(0.82)).add(grain).add(fine.mul(0.032));
    const sun = n.dot(vec3(0.5, 0.6, 0.48).normalize()).max(0);
    const light = vec3(0.62, 0.7, 0.63)
      .mul(n.y.mul(0.36).add(0.5))
      .add(vec3(1, 0.95, 0.8).mul(sun.mul(1.28).add(sun.pow(6).mul(0.16))));
    const rim = view.normalize().dot(n).saturate().oneMinus().pow(2);
    c = c
      .mul(light)
      .mul(1.08)
      .add(
        vec3(0.09, 0.11, 0.09)
          .mul(rim)
          .mul(smoothstep(0.35, 0.95, h)),
      );
    // Retain the valley shader at survey distance. Add indirect sky fill
    // where formations and hoof contact would disappear on dark slopes.
    const localLight = smoothstep(16, 44, view.length()).oneMinus();
    c = c.add(vec3(0.135, 0.124, 0.07).mul(localLight).mul(n.y.max(0.4)));
    const mist = view
      .length()
      .mul(-unit * fog)
      .exp()
      .oneMinus()
      .pow(2)
      .min(0.82);
    return sRGBTransferEOTF(
      mix(c, uniform(legacy.uniforms.fogColor.value), mist).max(0),
    );
  })();
  // Original tiled turbulence by David Hoskins and joltz0r.
  water.side = DoubleSide;
  water.colorNode = Fn(() => {
    const p = uv()
        .fract()
        .mul(2 * Math.PI)
        .sub(250)
        .toVar(),
      i = p.toVar();
    const c = float(1).toVar();
    for (let k = 1; k <= 5; k++) {
      const t = time
        .mul(0.5)
        .add(23)
        .mul(1 - 3.5 / k);
      i.assign(
        p.add(
          vec2(
            t.sub(i.x).cos().add(t.add(i.y).sin()),
            t.sub(i.y).sin().add(t.add(i.x).cos()),
          ),
        ),
      );
      const d = vec2(i.x.add(t).sin(), i.y.add(t).cos());
      c.addAssign(p.mul(0.005).div(d).length().reciprocal());
    }
    return sRGBTransferEOTF(
      vec3(0, 0.35, 0.5)
        .add(c.div(5).pow(1.4).sub(1.17).abs().pow(8))
        .saturate(),
    );
  })();
  return { soil, water, time };
}
