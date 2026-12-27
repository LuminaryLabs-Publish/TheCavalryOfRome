import {
  createObjectRegistryKit,
  instanceGeometry,
} from "../vendor/runtime.mjs";
import { tile, reliefGrid } from "./surfaces.mjs";
import * as T from "../vendor/graphics.mjs";
import { height } from "./atelier.mjs";
import { point, hexes, key, route } from "./war.mjs";
import { alive } from "./campaign.mjs";
const V = (x, y, z) => new T.Vector3(x, y, z);
const C = (color) => new T.Color(color);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function reliefGeometry(g) {
  const { positions, indices, uv } = reliefGrid(g, height, g.battle ? 72 : 160);
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const v = geo.attributes.position,
    colors = [];
  const pal = g.palette.map(C);
  for (let j = 0; j < v.count; j++) {
    const x = v.getX(j),
      z = v.getZ(j),
      y = v.getY(j);
    const grain = Math.sin(x * 171 + z * 37) * Math.cos(z * 71) * 0.085;
    let c = pal[0]
      .clone()
      .lerp(
        pal[1],
        clamp(
          0.48 +
            Math.cos(x * 1.17 + z * 1.86) * 0.29 +
            Math.sin(z * 2.2 + x * 0.66) * 0.21 +
            grain,
          0,
          1,
        ),
      );
    if (y > 0.46) c.lerp(pal[2], clamp((y - 0.46) * 1.78, 0, 1));
    if (y > (g.biome === "alpine" ? 0.89 : 1.85))
      c.lerp(
        C("#ebe6d5"),
        clamp((y - (g.biome === "alpine" ? 0.89 : 1.85)) * 1.8, 0, 1),
      );
    if (!g.battle && y < 0.115) c = C("#dab77f");
    if (!g.battle && y < -0.016) c = C("#1f908b");
    const n = g.battle ? 73 : 161;
    let shade = 0;
    for (const d of [-1, 1, -n, n])
      if (j + d >= 0 && j + d < v.count)
        shade += Math.max(0, v.getY(j + d) - y);
    c.multiplyScalar((1 + grain) * (1 - Math.min(0.28, shade * 0.25)));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
function addMesh(parent, geo, material) {
  const mesh = new T.Mesh(geo, material);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const standard = (opts) =>
  new T.MeshStandardMaterial({ roughness: 0.88, ...opts });
// Keep the four active surface pairs across scene changes. Dispose only the
// materials when changing chapters. Wrapped, mipmapped textures are shared.
function surfaceProvider() {
  const tiles = new Map(),
    textures = new Map();
  function channel(d, name) {
    const ref = d.textures[name];
    const id = d.id + "/" + ref.assetId;
    if (!textures.has(id)) {
      const family = ref.assetId.slice(0, -2),
        n = d.textureResolution.width;
      if (!tiles.has(family)) tiles.set(family, tile(family, n));
      const t = new T.DataTexture(tiles.get(family)[name], n, n);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.generateMipmaps = true;
      t.magFilter = T.LinearFilter;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.repeat.set(...d.uv.scale);
      t.needsUpdate = true;
      textures.set(id, t);
    }
    return textures.get(id);
  }
  return (d, options = {}) => {
    const m = standard({
      roughness: d.roughness,
      metalness: d.metalness,
      depthWrite: d.depthWrite,
      ...options,
      normalMap: channel(d, "normal"),
      roughnessMap: channel(d, "roughness"),
    });
    m.normalScale.set(...d.normalScale);
    return m;
  };
}
function ocean(group, material) {
  const geo = new T.PlaneGeometry(44, 34, 110, 98);
  geo.rotateX(-Math.PI / 2);
  const v = geo.attributes.position,
    c = [];
  for (let j = 0; j < v.count; j++) {
    let x = v.getX(j),
      z = v.getZ(j);
    const ripples =
      0.034 * Math.sin(14 * x + 3 * z) * Math.cos(z * 39) +
      0.014 * Math.sin(4 * x - z);
    v.setY(j, ripples);
    const b = clamp(
      (Math.hypot(x / 10, z / 7) - 0.77) * 2 +
        Math.sin(z * 3 + x) * 0.075 +
        ripples * 2,
      0,
      1,
    );
    const col = C("#449f9d").lerp(C("#123e55"), b);
    c.push(col.r, col.g, col.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  geo.computeVertexNormals();
  return addMesh(group, geo, material);
}
function line(group, points, r, c) {
  const geo = new T.TubeGeometry(
    new T.CatmullRomCurve3(points),
    points.length,
    r,
    5,
    false,
  );
  addMesh(group, geo, standard({ color: c }));
}
function clear(group) {
  const objects = new Set();
  group.traverse((o) => {
    if (o.geometry) objects.add(o.geometry);
    if (o.material) objects.add(o.material);
    if (o.isInstancedMesh) o.dispose();
  });
  group.clear();
  for (let o of objects) o.dispose();
}
function populate(group, models, placements, surface, rig) {
  const geometries = {
    box: () => new T.BoxGeometry(),
    pole: () => new T.CylinderGeometry(0.5, 0.5, 1, 7),
    ball: () => new T.SphereGeometry(0.5, 8, 5),
    stone: () => new T.IcosahedronGeometry(0.5, 0),
    spire: () => new T.ConeGeometry(0.5, 1, 7),
  };
  const batches = new Map(),
    base = new T.Object3D(),
    part = new T.Object3D();
  for (let a of placements) {
    base.position.set(a.x, a.y, a.z);
    base.rotation.y = a.yaw ?? 0;
    base.scale.setScalar(a.scale);
    base.updateMatrix();
    for (const p of models[a.model].parts) {
      const kind = p.geometry.descriptorId;
      const material = p.material.descriptorId,
        key = kind + "/" + material;
      if (!batches.has(key))
        batches.set(key, { kind, material, transforms: [], items: [] });
      const batch = batches.get(key);
      part.position.fromArray(p.transform.position);
      part.quaternion.fromArray(p.transform.rotation);
      part.scale.fromArray(p.transform.scale);
      part.updateMatrix();
      const mat = new T.Matrix4().multiplyMatrices(base.matrix, part.matrix);
      batch.transforms.push(...mat.elements);
      batch.items.push([mat, C(p.material.metadata.tint), a.delta]);
    }
  }
  for (const { kind, material, items, transforms } of batches.values()) {
    const instances = instanceGeometry(kind, transforms);
    const mesh = new T.InstancedMesh(
      geometries[kind](),
      surface(rig.materials[material]),
      instances.count,
    );
    mesh.instanceMatrix.array.set(instances.transforms);
    items.forEach(([, color], i) => mesh.setColorAt(i, color));
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    const motion = [];
    items.forEach(([mat, , delta], index) => {
      if (delta) motion.push({ index, mat, delta });
    });
    if (motion.length) {
      mesh.userData.motion = motion;
      mesh.frustumCulled = false;
    }
  }
}
export async function createVista(engine, docs, holder, select, settings) {
  let canvas = document.createElement("canvas");
  const scene = new T.Scene(),
    view = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 95);
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: true,
    forceWebGL: !navigator.gpu,
  });
  await renderer.init();
  holder.prepend(canvas);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const ground = new T.Group(),
    actors = new T.Group(),
    weather = new T.Group(),
    fx = new T.Group();
  scene.add(ground, actors, weather, fx);
  engine.installKit(createObjectRegistryKit());
  const surface = surfaceProvider(),
    rim = new T.DirectionalLight();
  let rig, modelClimate;
  const sun = new T.DirectionalLight();

  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 13,
    bottom: -13,
    near: 1,
    far: 39,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.022;
  const sky = new T.HemisphereLight();
  scene.add(sky, sun, rim);
  const atelier = engine.n.sequence.prepare(docs.atelier),
    layout = engine.n.sequence.prepare(docs.scenery),
    impacts = engine.n.sequence.prepare(docs.effects);
  const emit = (id, velocity, acceleration, count) =>
    impacts.run({
      definition: {
        id,
        emitters: [
          { id, count, lifetimeTicks: 31, velocity, acceleration, drag: 0.025 },
        ],
      },
    });
  const { frames } = await emit(
    "sparks",
    { min: [-1.35, 0.5, -1.35], max: [1.35, 3.54, 1.35] },
    [0, -5, 0],
    38,
  );
  let motionStart = -9999,
    metrics = {},
    slow = 0,
    zoom = 1,
    pan = [0, 0],
    basis = 0,
    active = "",
    battle = null,
    map,
    g,
    models,
    markers = [],
    wind,
    water,
    drag,
    startTime = 0,
    raf = 0,
    dirty = true,
    last = 0,
    fxStart = -2000,
    fxPos,
    fxCloud,
    w = 1,
    h = 1,
    lastBattle;
  const labels = holder.querySelector(".markers");
  const position = (x, y, z) => {
    const v = V(x, y, z).project(view);
    return [(v.x + 1) * w * 0.5, (1 - v.y) * h * 0.5];
  };
  function redraw() {
    w = holder.clientWidth;
    h = holder.clientHeight;
    if (!w || !h) return;
    const aspect = w / h,
      span =
        (battle
          ? Math.max(17.35, aspect * 12.8)
          : Math.max(19.7, aspect * 10.65)) / zoom;
    basis = span / w;
    const ease = settings.motion
      ? Math.max(0, 1 - (performance.now() - startTime) / 1250) ** 3
      : 0;
    const y = battle ? 23 : 16 - ease * 4.7;
    view.position.set(pan[0] + ease * 3, y, pan[1] + 13);
    view.lookAt(pan[0], 0.34, pan[1]);
    Object.assign(view, {
      left: -span / 2,
      right: span / 2,
      top: span / aspect / 2,
      bottom: -span / aspect / 2,
    });
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
    for (const m of markers) {
      let [x, y] = position(...m.at);
      if (!battle && w < 580 && zoom <= 1.01) {
        const i = Number(m.node.dataset.pick);
        y +=
          [0, -10, -9, -14, 0, 15, -5, -7, -10, 16, 0][i] *
          (map.id % 2 ? -1 : 1);
        x = clamp(
          x,
          4 + m.node.offsetWidth / 2,
          w - 4 - m.node.offsetWidth / 2,
        );
      }
      m.node.style.transform =
        "translate3d(" + x + "px," + y + "px,0) translate(-50%,-50%)";
    }
    dirty = true;
  }
  function resize() {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, settings.detail ? 1.55 : 1),
    );
    renderer.setSize(holder.clientWidth, holder.clientHeight, false);
    renderer.shadowMap.enabled = settings.detail;
    sun.shadow.needsUpdate = true;
    redraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(holder);
  function focus(x, z, mag = zoom) {
    zoom = clamp(mag, 0.91, 2.35);
    pan = [clamp(x, -7, 7), clamp(z, -5, 5)];
    redraw();
  }
  function marker(at, cls, html, title, cmd) {
    const node = document.createElement("button");
    node.className = cls;
    node.innerHTML = html;
    node.title = title;
    node.setAttribute("aria-label", title);
    node.dataset.pick = cmd;
    node.onclick = () => select(cmd);
    node.onfocus = () => {
      const [x, y] = position(...at);
      if (x < 25 || x > w - 25 || y < 25 || y > h - 25) focus(at[0], at[2]);
    };
    labels.append(node);
    markers.push({ node, at });
  }
  function weatherLayer() {
    clear(weather);
    const wet = map.weather === "rain",
      snow = map.weather === "snow";
    const geo = new T.BufferGeometry(),
      list = [];
    for (let i = 0; i < (wet ? 840 : snow ? 480 : 135); i++)
      list.push(
        Math.sin(i * 349.6) * 13,
        (i * 1.13) % 6,
        Math.cos(i * 15.3) * 11,
      );
    geo.setAttribute("position", new T.Float32BufferAttribute(list, 3));
    wind = new T.Points(
      geo,
      new T.PointsMaterial({
        size: snow ? 0.068 : wet ? 0.037 : 0.043,
        color: wet ? 0xc8eef4 : snow ? 0xffffff : 0xffe39d,
        transparent: true,
        opacity: snow ? 0.82 : 0.52,
        depthWrite: false,
      }),
    );
    weather.add(wind);
  }
  async function build() {
    clear(ground);
    if (modelClimate !== map.biome) {
      const { objects } = await atelier.run({ climate: map });
      engine.n.object.loadSnapshot({ objects });
      models = engine.n.object.getSnapshot().objects;
      modelClimate = map.biome;
    }
    const res = await layout.run({
      request: { map, battle: battle ? { features: battle.features } : null },
    });
    g = res.ground;
    rig = res.rig;
    scene.background = C("#123d50");
    scene.fog = new T.FogExp2(rig.fogTint, rig.fog);
    for (const d of rig.lights) {
      const light = { sky, sun, rim }[d.id];
      light.color.set(d.color);
      light.intensity = d.intensity;
      light.castShadow = d.castsShadow;
      if (d.position) light.position.set(...d.position);
      if (d.metadata.ground) light.groundColor.set(d.metadata.ground);
    }
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
    addMesh(
      ground,
      reliefGeometry(g),
      surface(rig.materials.soil, { vertexColors: true }),
    );
    water = null;
    if (!battle) {
      water = ocean(ground, surface(rig.materials.sea, { vertexColors: true }));
      for (const [i, j] of map.edges) {
        const a = map.sites[i],
          b = map.sites[j],
          p = [];
        for (let k = 0; k <= 24; k++) {
          const t = k / 24,
            x = a.x + (b.x - a.x) * t + 0.092 * Math.sin(t * 6.28),
            z = a.z + (b.z - a.z) * t + 0.09 * Math.sin(t * 3.14);
          p.push(V(x, height(g, x, z) + 0.04, z));
        }
        line(ground, p, 0.055, "#eed799");
      }
    } else {
      // Roads and impassable water appear on the same axial cells used by combat.
      for (const cell of hexes(4)) {
        const [x, z] = point(cell),
          f = battle.features.find((a) => a.q === cell.q && a.r === cell.r);
        const color =
          {
            river: "#2685a2",
            bridge: "#2685a2",
            wood: "#516c31",
            rock: "#6c6659",
            road: "#cda766",
            farm: "#bfad60",
          }[f?.type] || g.palette[(cell.q + cell.r) % 2 === 0 ? 0 : 1];
        const geo = new T.CylinderGeometry(0.967, 0.979, 0.054, 6);
        const m = addMesh(
          ground,
          geo,
          standard({
            color,
            transparent: true,
            opacity: f?.type?.match(/river|bridge/) ? 1 : 0.65,
          }),
        );
        m.position.set(x, 0.031, z);
      }
    }
    populate(ground, models, res.placements, surface, rig);
    weatherLayer();
  }
  function ring(x, y, z, r, color, opacity = 0.93) {
    let m = addMesh(
      actors,
      new T.TorusGeometry(r, 0.034, 6, 40),
      new T.MeshBasicMaterial({ color, transparent: true, opacity }),
    );
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
  }
  async function show(s, world, choices = {}) {
    map = world;
    battle = s.session?.battle.battle ?? null;
    if (!settings.motion) motionStart = -9999;
    const tag = map.id + "-" + (battle ? s.target : "map");
    if (tag !== active) {
      active = tag;
      zoom = 1;
      pan = [0, 0];
      lastBattle = null;
      fxStart = -2000;
      await build();
      startTime = performance.now();
      resize();
    }
    clear(actors);
    markers = [];
    labels.replaceChildren();
    const things = [];
    motionStart = -9999;
    if (!battle) {
      for (let p of map.sites) {
        let mode = route(s, p.i),
          owned = mode === "Roman",
          chosen = s.target === p.i,
          y = height(g, p.x, p.z);
        const size = p.i % 10 ? 0.6 : 0.86;
        things.push({
          model: owned ? "rome" : "enemy",
          x: p.x - 0.286,
          y: y + 0.43,
          z: p.z,
          scale: size,
          yaw: 0.03,
        });
        if (chosen) ring(p.x, y + 0.115, p.z, size * 1.31, 0xffdf67);
        marker(
          [p.x, y + 0.09, p.z + 0.887],
          [
            "place",
            mode,
            chosen ? "selected" : "",
            p.i === 10 ? "capital" : "",
          ].join(" "),
          "<i></i>" + p.name + (p.i === 10 ? " ✦" : ""),
          p.name + " · " + mode,
          p.i,
        );
      }
    } else {
      for (const c of choices.moves ?? []) {
        const [x, z] = point(c);
        const m = addMesh(
          actors,
          new T.CylinderGeometry(0.927, 0.927, 0.023, 6),
          new T.MeshBasicMaterial({
            color: 0x9cded9,
            transparent: true,
            opacity: 0.5,
          }),
        );
        m.position.set(x, 0.081, z);
        marker(
          [x, 0.14, z],
          "move",
          "◆",
          "Move to " + key(c.q, c.r) + " · " + c.cost + " movement",
          "cell:" + key(c.q, c.r),
        );
      }
      for (let u of battle.units.filter(alive)) {
        const [x, z] = point(u),
          own = u.side === "attacker",
          chosen = u.id === choices.id,
          target = choices.targets?.some((a) => a.unitId === u.id),
          facing = own ? Math.PI : 0;
        const mat = own ? "#811623" : "#064873";
        const m = addMesh(
          actors,
          new T.CylinderGeometry(0.694, 0.73, 0.108, 32),
          standard({ color: mat }),
        );
        m.position.set(x, 0.135, z);
        ring(
          x,
          0.2,
          z,
          chosen || target ? 0.769 : 0.693,
          chosen ? 0xffda47 : target ? 0xff5126 : own ? 0xffc37d : 0x72d3ff,
        );
        const old = lastBattle?.units.find((v) => v.id === u.id);
        let delta;
        if (settings.motion && old && (old.q !== u.q || old.r !== u.r)) {
          const [ox, oz] = point(old);
          delta = [ox - x, oz - z];
          motionStart = performance.now();
        }
        for (let j of u.type === "heavy" ? [0] : [-1, 1])
          things.push({
            delta,
            model: u.side + u.type,
            x: x + j * 0.241,
            y: 0.19,
            z,
            scale: u.type === "heavy" ? 0.645 : 0.601,
            yaw: facing,
          });
        marker(
          [x, 0.135, z + 0.566],
          "squad " +
            u.side +
            (chosen ? " selected" : "") +
            (target ? " target" : ""),
          (target ? "⚔ " : "") +
            { heavy: "C", light: "S", medium: "L" }[u.type] +
            " " +
            u.strength,
          (own ? "Roman " : "Enemy ") +
            u.label +
            " · " +
            u.strength +
            " strength · " +
            u.morale +
            " morale",
          "unit:" + u.id,
        );
        if (old && old.strength > u.strength) burst(x, z);
      }
      for (const old of lastBattle?.units ?? [])
        if (alive(old) && !alive(battle.units.find((v) => v.id === old.id)))
          burst(...point(old));
      lastBattle = battle;
    }
    populate(actors, models, things, surface, rig);
    sun.shadow.needsUpdate = true;
    redraw();
  }
  function burst(x, z) {
    clear(fx);
    fxStart = performance.now();
    fxPos = [x, z];
    const geom = new T.BufferGeometry();
    geom.setAttribute(
      "position",
      new T.Float32BufferAttribute(new Float32Array(38 * 3), 3),
    );
    fxCloud = new T.Points(
      geom,
      new T.PointsMaterial({
        color: 0xffca60,
        size: 0.123,
        transparent: true,
        depthWrite: false,
      }),
    );
    fx.add(fxCloud);
  }
  function animate(now) {
    raf = requestAnimationFrame(animate);
    if (!active || document.hidden) return;
    if (settings.motion && now - startTime < 1450) redraw();
    const moving = settings.motion && now - last >= (settings.detail ? 40 : 75);
    if (
      now - last > 180 &&
      last &&
      now - last < 1500 &&
      document.visibilityState === "visible"
    )
      slow++;
    if (
      !dirty &&
      (!moving || (slow > 3 && now - fxStart > 1200 && motionStart < 0))
    )
      return;
    dirty = false;
    last = now;
    if (motionStart > 0) {
      const t = clamp((now - motionStart) / 440, 0, 1),
        move = 1 - t * t * (3 - 2 * t);
      const mat = new T.Matrix4();
      for (let mesh of actors.children)
        if (mesh.userData.motion) {
          for (let { index, mat: original, delta } of mesh.userData.motion) {
            mat.copy(original);
            mat.elements[12] += move * delta[0];
            mat.elements[14] += move * delta[1];
            mat.elements[13] += Math.abs(Math.sin(t * Math.PI * 3)) * 0.074;
            mesh.setMatrixAt(index, mat);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }
      sun.shadow.needsUpdate = true;
      if (t === 1) motionStart = -9999;
    }
    if (moving && wind) {
      const v = wind.geometry.attributes.position;
      for (let i = 0; i < v.count; i++)
        v.setY(
          i,
          6 -
            ((i * 1.13 + now * (map.weather === "rain" ? 0.007 : 0.00075)) % 6),
        );
      v.needsUpdate = true;
      wind.position.x = Math.sin(now * 0.00061);
      if (water) {
        water.position.y = Math.sin(now * 0.0017) * 0.022;
        water.material.normalMap.offset.set(
          (now * 0.000015) % 1,
          (now * 0.000009) % 1,
        );
        water.material.roughnessMap.offset.copy(
          water.material.normalMap.offset,
        );
      }
    }
    if (fxCloud) {
      const tick = Math.floor((now - fxStart) * 0.03);
      fxCloud.visible = settings.motion && tick >= 0 && tick < 30;
      if (fxCloud.visible) {
        fxCloud.material.opacity = 1 - tick / 30;
        const attr = fxCloud.geometry.attributes.position;
        frames[tick].particles.forEach(({ position: [x, y, z] }, i) =>
          attr.setXYZ(i, x + fxPos[0], y + 0.54, z + fxPos[1]),
        );
        attr.needsUpdate = true;
        fxCloud.frustumCulled = false;
      }
    }
    renderer.render(scene, view);
    metrics = {
      calls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
    };
  }
  canvas.addEventListener("pointerdown", (e) => {
    drag = [e.clientX, e.clientY, ...pan];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag)
      focus(
        drag[2] - (e.clientX - drag[0]) * basis,
        drag[3] - (e.clientY - drag[1]) * basis * 1.25,
      );
  });
  canvas.addEventListener("pointerup", (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 6) {
      let best = Infinity,
        cmd;
      for (let m of markers) {
        let [x, y] = position(...m.at);
        if (!battle && w < 580 && zoom <= 1.01) {
          const i = Number(m.node.dataset.pick);
          y +=
            [0, -10, -9, -14, 0, 15, -5, -7, -10, 16, 0][i] *
            (map.id % 2 ? -1 : 1);
          x = clamp(
            x,
            4 + m.node.offsetWidth / 2,
            w - 4 - m.node.offsetWidth / 2,
          );
        }
        const d = Math.hypot(
          x - e.offsetX,
          y -
            e.offsetY -
            (m.node.classList.contains("move") ? 0 : 0.58 / basis),
        );
        if (d < best && d < 0.93 / basis) {
          best = d;
          cmd = m.node.dataset.pick;
        }
      }
      if (cmd != null) select(cmd);
    }
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      focus(...pan, zoom * Math.exp(-e.deltaY * 0.001));
    },
    { passive: false },
  );
  resize();
  raf = requestAnimationFrame(animate);
  return {
    show,
    resize,
    focus,
    zoom: (factor) => (factor ? focus(...pan, zoom * factor) : focus(0, 0, 1)),
    stats: () => ({
      provider: renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL2",
      models: Object.keys(models ?? {}).length,
      ...metrics,
    }),
  };
}
