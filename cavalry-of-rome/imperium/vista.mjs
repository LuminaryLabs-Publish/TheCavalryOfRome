import { createRide } from "./ride-view.mjs";
import { valleyView } from "./valley-view.mjs";
import { meadow } from "./meadow.mjs";
import { bearings } from "./bearings.mjs";
import { inlay, watercourse, soundings } from "./fresco.mjs";
import { loadSculptures } from "./sculpt.mjs";
import { rollingMist } from "./mist.mjs";
import { arrange } from "./anchors.mjs";
import { effects, cues } from "./spectacle.mjs";
import { panorama, overlook, frameCamera } from "./horizon.mjs";
import { inkStudio, pigment } from "./ink.mjs";
import { createObjectRegistryKit } from "../vendor/runtime.mjs";
import { populate } from "./battalions.mjs";
import { reliefGrid } from "./surfaces.mjs";
import {ranksOnField, column, reserves, bastion} from "./cohorts.mjs";
import * as T from "../vendor/graphics.mjs";
import { height, groundContact } from "./atelier.mjs";
import { point, key, route } from "./war.mjs";
import { alive } from "./campaign.mjs";
const V = (x, y, z) => new T.Vector3(x, y, z);
const C = (color) => new T.Color(color);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function reliefGeometry(g) {
  const { positions, indices, uv } = reliefGrid(g, height, g.segments);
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
    if (y > (g.biome === "alpine" ? 0.89 : g.chart.land ? 2.65 : 1.85))
      c.lerp(
        C("#ebe6d5"),
        clamp((y - (g.biome === "alpine" ? 0.89 : 1.85)) * 1.8, 0, 1),
      );
    if (!g.battle && y < 0.115) c = C("#dab77f");
    if (!g.battle && y < -0.016) c = C("#1f908b");
    const n = g.segments + 1;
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
const standard = pigment;
function ocean(group, material) {
  const geo = new T.PlaneGeometry(110, 110, 124, 124);
  geo.rotateX(-Math.PI / 2);
  const v = geo.attributes.position,
    c = [];
  for (let j = 0; j < v.count; j++) {
    let x = v.getX(j),
      z = v.getZ(j);
    const ripples =
      0.013 * Math.sin(3 * x + 3 * z) * Math.cos(z * 2) +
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
// Keep the last shadow map bound between refreshes. Switching it off changes
// the lighting shader on every receiver when the adaptive tier changes.
export function shadowControl(shadowMap, shadow) {
  let updated = -Infinity;
  let moving = false;
  shadow.autoUpdate = false;
  return {
    configure(enabled) {
      shadowMap.enabled = enabled;
      shadow.needsUpdate = enabled;
    },
    frame(now, limited, playing) {
      if (!shadowMap.enabled) return;
      // Include the first settled frame so a stopped rider keeps no trail.
      if (
        playing ||
        moving ||
        shadow.needsUpdate ||
        now - updated >= (limited ? 340 : 170)
      ) {
        shadow.needsUpdate = true;
        updated = now;
      }
      moving = playing;
    },
  };
}
export async function createVista(
  engine,
  docs,
  holder,
  select,
  settings,
  sound,
) {
  const pen = T.uniform(0.88);
  let armies,
    city,
    guard,
    clouds,
    mist,
    atTitle = false,
    finale = false,
    armyTag = "",
    currentFormation = null,
    scenery = [],
    detailTier = 1,
    roster = [],
    filmToken = "";
  const film = new T.PerspectiveCamera(38, 1, 0.05, 105),
    pageant = new T.Group(),
    formations = new T.Group(),
    villages = new T.Group();
  const filmPen = T.uniform(1.41);
  let recentMs = 16,
    low = false,
    samples = 0,
    cool = 0,
    settle = 0,
    poseEnd = 0,
    pendingPose = 0,
    skin = 1;
  const canvas = document.createElement("canvas");
  const scene = new T.Scene(),
    view = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 95);
  // Use the actual game canvas for capability detection. A separate
  // WebGL probe would allocate a second graphics context at startup.
  const context = navigator.gpu ? undefined : canvas.getContext("webgl2", {
    antialias: true, alpha: true, depth: true, stencil: false,
  });
  if (context === null) throw Error("WebGL2 unavailable");
  const renderer = new T.WebGPURenderer({
    canvas, context,
    antialias: true,
    forceWebGL: !navigator.gpu,
  });
  const [, book] = await Promise.all([renderer.init(), loadSculptures()]);
  holder.prepend(canvas);
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const ground = new T.Group(),
    actors = new T.Group(),
    weather = new T.Group(),
    fx = new T.Group();
  scene.add(ground, actors, weather, fx, formations, pageant, villages);
  engine.installKit(createObjectRegistryKit());
  const surface = inkStudio(),
    rim = new T.DirectionalLight();
  let rig, modelClimate;
  const sun = new T.DirectionalLight();

  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const shadows = shadowControl(renderer.shadowMap, sun.shadow);
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 15,
    bottom: -15,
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
    particles = await effects(engine, docs.effects, fx, settings, sound);
  let peakParticles = 0,
    metrics = {},
    zoom = 1,
    pan = [0, 0],
    basis = 0,
    tiltScale = 1,
    active = "",
    battle = null,
    map,
    g,
    models,
    markers = [],
    wind,
    water,
    current,
    breeze,
    drag,
    startTime = 0,
    raf = 0,
    dirty = true,
    last = 0,
    w = 1,
    h = 1,
    rider,
    traffic,
    lastBattle;
  const valley = valleyView(engine, docs, renderer, settings, surface, clear);
  let building = false,
    terrainMode = false,
    marching = false;
  let priorPhase, rankSettling=false, rankLayer, reliefCount=0, dispatch, activeClips=new Map();
  const held = new Set(),
    convoys = new T.Group();
  const offset = (x, z) => (g?.chart.land ? groundContact(g, x, z) - 0.058 : 0);
  const burstOnGround = (name, x, y, z, at, voice, to) => {
    const y0 = offset(x, z);
    particles.burst(
      name,
      x,
      y + y0,
      z,
      at,
      voice,
      to && [to[0], to[1], offset(to[0], to[1]) - y0],
    );
  };
  const preview = bearings(
    actors,
    () => {
      dirty = true;
    },
    offset,
  );
  const labels = holder.querySelector(".markers");
  const position = (x, y, z) => {
    const v = terrainMode ? valley.position(x, y, z) : V(x, y, z).project(view);
    if (v.z > 1 || v.z < -1) return [-2000, -2000];
    return [(v.x + 1) * w * 0.5, (1 - v.y) * h * 0.5];
  };
  function redraw() {
    w = holder.clientWidth;
    h = holder.clientHeight;
    if (!w || !h) return;
    if (terrainMode && valley.active) {
      basis = valley.updateCamera(w, h, performance.now());
      valley.table.updateMatrixWorld();
      zoom = valley.zoom;
      tiltScale = 1 / Math.sin(valley.pitch);
      pen.value = clamp(
        (battle?.land ? 1.02 : 0.72) *
          renderer.getPixelRatio() *
          Math.sqrt(zoom),
        0.6,
        2.08,
      );
    } else {
      const aspect = w / h,
        span =
          (battle
            ? Math.max(17.35, aspect * 12.8)
            : Math.max(19.7, aspect * 10.65)) / zoom;
      basis = span / w;
      const ease =
        !battle && settings.motion && !atTitle
          ? Math.max(0, 1 - (performance.now() - startTime) / 1250) ** 3
          : 0;
      // Keep the overview top-down. At inspection distances the horizon
      // opens gradually, with a vertical correction to keep the subject framed.
      const t = clamp((zoom - 1.62) / 1.65, 0, 1);
      const tilt = t * t * (3 - 2 * t);
      const y = (battle ? 23 - 13.8 * tilt : 16 - 7.38 * tilt) - ease * 7.3;
      const eye = 0.34 + 0.38 * tilt;
      tiltScale = Math.hypot(13, y - eye) / (y - eye);
      pen.value = clamp(
        (0.86 + (zoom - 1) * 0.49) * renderer.getPixelRatio(),
        0.61,
        2.12,
      );
      filmPen.value = Math.min(2.3, 1.45 * renderer.getPixelRatio());
      const limitX = Math.max(tilt * 7.4, (battle ? 8.8 : 9.8) - span * 0.5);
      const limitZ = Math.max(
        tilt * 6.1,
        (battle ? 7.6 : 6.6) - (span / aspect) * 0.55,
      );
      pan = [clamp(pan[0], -limitX, limitX), clamp(pan[1], -limitZ, limitZ)];
      view.position.set(pan[0] + ease * 3, y, pan[1] + 13);
      view.lookAt(pan[0], eye, pan[1]);
      Object.assign(view, {
        left: -span / 2,
        right: span / 2,
        top: span / aspect / 2,
        bottom: -span / aspect / 2,
      });
      view.updateProjectionMatrix();
      view.updateMatrixWorld();
    }
    // Move targets and formation badges share a projection. Keep their
    // interactive centers separate even at small widths or on a steep bank.
    const fitted = terrainMode && markers.length;
    const visible = [];
    const sizes = markers.map((m) => {
      const [x, y] = position(...m.at);
      const off = x < 0 || x > w || y < 0 || y > h;
      m.node.hidden = off;
      if (!off) visible.push(m);
      return {
        x,
        y,
        w: fitted ? m.node.offsetWidth : 0,
        h: fitted ? m.node.offsetHeight : 0,
      };
    });
    let places;
    if (fitted) {
      const bounds = holder.getBoundingClientRect();
      const reserved = [...holder.querySelectorAll("#key,.camera,#roads:not(:empty)")].map(
        (el) => {
          const r = el.getBoundingClientRect();
          return {
            x: r.x - bounds.x + r.width / 2,
            y: r.y - bounds.y + r.height / 2,
            w: r.width,
            h: r.height,
          };
        },
      );
      const visibleSizes = sizes.filter((v, i) => !markers[i].node.hidden);
      const coords = arrange(visibleSizes, w, h, reserved);
      places = markers.map((m) => coords[visible.indexOf(m)]);
    }
    for (const [i, m] of markers.entries()) {
      const [x, y] = places?.[i] ?? [sizes[i].x, sizes[i].y];
      m.screen = [x, y];
      m.node.style.transform =
        "translate3d(" + x + "px," + y + "px,0) translate(-50%,-50%)";
    }
    dirty = true;
  }
  function adjustTerrain() {
    if (!rig || !scenery.length) return;
    clear(villages);
    city = populate(villages, models, scenery, surface, rig, {
      region: map.id,
      book,
      pen,
      quality: detailTier,
      battlefield: !!battle,
    });
    sun.shadow.needsUpdate = true;
    dirty = true;
  }
  function resize() {
    renderer.setPixelRatio(
      Math.min(
        settings.detail && !low
          ? Math.max(1.25, devicePixelRatio)
          : devicePixelRatio,
        settings.detail ? 2 : 1,
        Math.sqrt(
          2880000 / Math.max(1, holder.clientWidth * holder.clientHeight),
        ),
      ) * skin,
    );
    renderer.setSize(holder.clientWidth, holder.clientHeight, false);
    if (!settings.motion) {
      particles.reset(scenery);
      city?.update(0);
      armies?.update(1e12);
      rankLayer?.update(1e12);
      guard?.update(0);
      poseEnd = 0;
      pendingPose = 0;
    }
    detailCheck();
    rider?.resize();
    shadows.configure(settings.detail);
    redraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(holder);
  function detailCheck() {
    const wanted =
      !settings.detail || low
        ? 0
        : zoom > 1.58
          ? 2
          : zoom < 1.34
            ? 1
            : Math.max(1, detailTier);
    if (wanted !== detailTier) {
      detailTier = wanted;
      adjustTerrain();
      if (currentFormation && !pendingPose) deploy(currentFormation);
    }
  }
  function deploy(things) {
    currentFormation = things;
    clear(formations);
    rankLayer=terrainMode&&battle?ranksOnField(formations,battle,activeClips,(x,z)=>groundContact(g,x,z),dispatch,low||!settings.detail):null;
    rankLayer?.update(settings.motion?performance.now():1e12);
    armies = populate(formations, models, things, surface, rig, {
      region: map.id,
      pen,
      book,
      hero: true,
      quality: detailTier,
    });
    sun.shadow.needsUpdate = true;
  }
  function focus(x, z, mag = zoom) {
    if (terrainMode) {
      pan = [x, z];
      valley.focus(x, z, mag);
      redraw();
      return;
    }
    startTime = -9999;
    zoom = clamp(mag, 0.91, 3.38);
    pan = [x, z];
    detailCheck();
    redraw();
  }
  function marker(at, cls, html, title, cmd) {
    const node = document.createElement("button");
    node.className = cls;
    node.innerHTML = html;
    node.title = title;
    node.setAttribute("aria-label", title);
    node.dataset.pick = cmd;
    node.onclick = () => {
      if (terrainMode && !battle) valley.select(Number(cmd), true);
      select(cmd);
    };
    if (terrainMode && !battle) {
      node.onpointerenter = () => {
        valley.hover(Number(cmd));
        dirty = true;
      };
      node.onpointerleave = () => {
        valley.hover(null);
        dirty = true;
      };
    }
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
  async function build(target, s) {
    if (!terrainMode) clear(ground);
    if (modelClimate !== map.biome) {
      const { objects } = await atelier.run({ climate: map });
      engine.n.object.loadSnapshot({ objects });
      models = engine.n.object.getSnapshot().objects;
      modelClimate = map.biome;
    }
    const ready=arrival&&battle&&arrival.plan===s.session.battle.seed&&arrival.target===target?await arrival.task:null;
    arrival=null;
    const res = ready??await layout.run({
      request: {
        map,
        battle: battle
          ? {
              features: battle.features,
              target,
              ...(battle.land ? { land: battle.land } : {}),
            }
          : null,
      },
    });
    g = res.ground;
    rig = res.rig;
    if (terrainMode) {
      clear(convoys);
      dispatch=await engine.n.campaign.dispatch(target);
      const result = await valley.mount(
        s,
        map,
        battle,
        res,
        { ground: convoys, surface, rig, pen, particles, dispatch },
        w / h,
      );
      if(battle&&s.target===10)bastion(convoys,battle,(x,z)=>groundContact(g,x,z),dispatch);
      reliefCount=battle?reserves(convoys,battle,(x,z)=>groundContact(g,x,z),dispatch,low||!settings.detail):0;
      map = result.map;
      scenery = result.scenery;
      traffic = result.traffic;
      valley.table.add(convoys, actors, weather, fx, formations, villages);
      particles.reset(scenery);
      adjustTerrain();
      weatherLayer();
      if (!battle) {
        const site = valley.region.sites[target] ?? valley.region.sites[1];
        weather.position.set(site.x, site.base, site.z);
      } else weather.position.set(0, 0, 0);
      return;
    }
    scene.add(actors, weather, fx, formations, villages);
    scenery = res.placements.map((a) =>
      a.model === "city"
        ? { ...a, variant: (map.id + (a.x < 0 ? 0 : 1)) % 4 }
        : a,
    );
    clouds = panorama(ground, g, rig, surface, scenery);
    mist = rollingMist(ground, g, map);
    particles.reset(scenery);
    scene.background = C("#eac99e");
    scene.fog = new T.Fog(rig.fogTint, 27, rig.fog > 0.01 ? 48 : 67);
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
    const terrain = reliefGeometry(g);
    addMesh(
      ground,
      terrain,
      inlay(
        surface(rig.materials.soil, { vertexColors: true }),
        g,
        scenery,
        settings.detail ? 2048 : 1024,
      ),
    );
    const sea = surface(rig.materials.sea, { vertexColors: true });
    water = ocean(ground, battle ? sea : soundings(sea, g, terrain));
    if (battle) water.position.y = battle.land ? -5 : -1;
    breeze = meadow(ground, res.clumps, g.biome, g.chart.seed);
    current = watercourse(ground, g.chart, surface, rig.materials.sea);
    if (!battle) {
      for (const [edge, [i, j]] of map.edges.entries()) {
        const a = map.sites[i],
          b = map.sites[j];
        if (i === 0 || j === 10) {
          const route = g.chart.routes[edge]
            .slice(6, 19)
            .map(([x, z]) => [x, groundContact(g, x, z), z]);
          scenery.push({
            model: i === 0 ? "attackermedium" : "defenderlight",
            x: route[6][0],
            y: route[6][1],
            z: route[6][2],
            scale: 0.218,
            yaw: Math.atan2(b.x - a.x, b.z - a.z),
            tier: 0,
            route,
          });
        }
      }
    }
    traffic = null;
    adjustTerrain();
    weatherLayer();
  }
  // Persistent buffers replace per-command meshes and materials.
  const overlay = (geo, mat, capacity, tinted = true) => {
    const mesh = new T.InstancedMesh(geo, mat, capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // The same pool serves every turn and every theater. Mark colour dynamic
    // before the first draw too, including slots beyond this army's size.
    if (tinted)
      mesh.instanceColor = new T.InstancedBufferAttribute(
        new Float32Array(capacity * 3),
        3,
      ).setUsage(T.DynamicDrawUsage);
    actors.add(mesh);
    return mesh;
  };
  const halos = overlay(
    new T.TorusGeometry(1, 0.044, 5, 32).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.93 }),
    32,
  );
  // Keep allegiances intrinsic to the base. A previous deployment can have
  // fewer formations or a different roster order, even within one chapter.
  const foot = new T.CylinderGeometry(0.694, 0.73, 0.108, 24);
  const romans = overlay(foot, standard({ color: "#811623" }), 16, false);
  const enemies = overlay(foot, standard({ color: "#064873" }), 16, false);
  const highlights = overlay(
    new T.CylinderGeometry(0.927, 0.927, 0.023, 6),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.49,
      depthWrite: false,
    }),
    61,
  );
  const transform = new T.Matrix4();
  function stamp(mesh, x, y, z, r, color) {
    if (g.chart.land) y += groundContact(g, x, z) - 0.058;
    transform.makeScale(r, r, r).setPosition(x, y, z);
    mesh.setMatrixAt(mesh.count, transform);
    if (mesh.instanceColor) mesh.setColorAt(mesh.count, C(color));
    mesh.count++;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  function ring(x, y, z, r, color) {
    stamp(halos, x, y, z, r, color);
  }
  // Follow the actual adjacent road before descending to the tactical grid.
  // The order is already saved. Skipping this shot cannot spend a second day.
  let arrival;
  async function march(state,next) {
    if (
      !settings.motion ||
      settings.fast ||
      document.hidden ||
      battle ||
      !g ||
      !models
    )
      return;
    // Prepare the real encounter during the flight. Never advance the
    // simulation or commit charges from a render callback.
    const plan=next?.session?.battle.battle;
    if(plan){
      const target=state.target;
      const original=engine.n.campaign.getMap();
      arrival={plan:next.session.battle.seed,target,task:layout.run({request:{map:original,battle:{features:plan.features,target,...(plan.land?{land:plan.land}:{})}}}).catch(()=>null)};
    }
    const target = map.sites[state.target];
    const source = state.held
      .slice()
      .reverse()
      .find((i) => target.links.includes(i));
    const edge = map.edges.findIndex(
      (e) => e.includes(target.i) && e.includes(source),
    );
    if (edge < 0) return;
    const path = g.chart.routes[edge].slice();
    if (map.edges[edge][0] !== source) path.reverse();
    const ride = path.length > 9 ? path.slice(3, -3) : path;

    const at = performance.now(),
      ms = clamp(ride.length * 20, 3000, 5500);
    const groundAt = (x, z) => groundContact(g, x, z) + 0.022;
    const company = state.roster.flatMap((unit, r) =>
      [-1, 0, 1].map((side) => {
        const route = ride.map(([x, z], i) => {
          const [u, v] = ride[Math.min(ride.length - 1, i + 1)],
            [a, b] = ride[Math.max(0, i - 1)];
          const f = (side * 0.105) / (Math.hypot(u - a, v - b) || 1);
          return [x + (v - b) * f, z - (u - a) * f];
        });
        const [x, z] = route.at(-1);
        return {
          key: "road-" + r + "/" + side,
          model: "attacker" + unit.type,
          scale: 0.23,
          x,
          z,
          y: groundAt(x, z),
          walkHeight: groundAt,
          yaw: 0,
          tier: 1,
          actions: [
            {
              kind: "move",
              path: route,
              at: at + r * 78,
              ms: ms - 100 - state.roster.length * 78,
            },
          ],
        };
      }),
    );
    const escort = new T.Group();
    const columnAt=column(escort,state.roster,ride,groundAt,low||!settings.detail);
    columnAt(0,at);
    valley.scene.add(escort);
    marching = true;
    holder.classList.add("in-flight");
    let frame, timer, cleanup;
    const oldOpacity = labels.style.opacity;
    const oldStart = startTime;
    startTime = -9999;
    try {
      const riders = populate(escort, models, company, surface, rig, {
        region: map.id,
        book,
        quality: 1,
        pen,
        hero: true,
      });
      await new Promise((resolve) => {
        const skip = () => {
          resolve();
        };
        const key = (e) => {
          if (e.key === "Escape" || e.key === " ") {
            e.preventDefault();
            skip();
          }
        };
        const finish = () => {
          cancelAnimationFrame(frame);
          clearTimeout(timer);
          document.removeEventListener("keydown", key, true);
          document.removeEventListener("visibilitychange", skip);
          canvas.removeEventListener("pointerdown", skip);
        };
        cleanup = finish;
        document.addEventListener("keydown", key, true);
        document.addEventListener("visibilitychange", skip);
        canvas.addEventListener("pointerdown", skip);
        // Avoid losing the entire procession while a slow device compiles
        // its first scene. The player can still skip it immediately.
        timer = setTimeout(skip, ms + 8500);
        let nextStep=at+740, elapsed=0, prev=at;
        const advance = (now) => {
          elapsed+=clamp(now-prev,0,270);
          prev=now;
          const t = clamp(elapsed / ms, 0, 1),
            p = t * t * (3 - 2 * t);
          const k = p * (ride.length - 1),
            j = Math.min(ride.length - 2, Math.floor(k)),
            f = k - j;
          const x = ride[j][0] * (1 - f) + ride[j + 1][0] * f,
            z = ride[j][1] * (1 - f) + ride[j + 1][1] * f;
          valley.follow(x, z, p);
          labels.style.opacity = String(1 - Math.min(1, p * 3));
          riders.update(at+elapsed);
          columnAt(p,at+elapsed);
          if(now>=nextStep&&p<0.92){
            sound?.play?.("step",p-.5);
            nextStep=now+690;
          }
          sun.shadow.needsUpdate = true;
          redraw();
          if (t < 1 && settings.motion) frame = requestAnimationFrame(advance);
          else skip();
        };
        frame = requestAnimationFrame(advance);
      });
    } finally {
      cleanup?.();
      startTime = oldStart;
      labels.style.opacity = oldOpacity;
      marching = false;
      holder.classList.remove("in-flight");
      escort.removeFromParent();
      clear(escort);
    }
  }
  async function show(s, world, choices = {}) {
    if (building) return;
    building = true;
    // Overview and ordinary battles can use the smaller meshes immediately.
    const hero = book?.warm();
    const loading = !atTitle && !valley.active;
    if (loading) {
      holder.classList.add("opening-valley");
      holder.setAttribute("aria-busy", "true");
      await new Promise((r) => requestAnimationFrame(r));
    }
    try {
      if (s.phase === "victory") await hero;
      await present(s, world, choices);
    } finally {
      building = false;
      holder.classList.remove("opening-valley");
      holder.removeAttribute("aria-busy");
    }
  }
  async function present(s, world, choices = {}) {
    const events = choices.events ?? [],
      prior = lastBattle;
    map = world;
    battle = s.session?.battle.battle ?? null;
    finale = s.phase === "victory";
    // Let the decisive blow land before clearing the board for a report.
    // Campaign state and save have already been committed.
    if (!battle && prior && s.phase === "report" && events.length) {
      const first = performance.now(),
        end = first + (settings.fast ? 230 : 480);
      const clips = cues(
        prior,
        prior,
        events,
        first,
        settings,
        map.weather,
        burstOnGround,
      );
      if (settings.motion && clips.size && !document.hidden) {
        const remaining = unitsFor(prior, clips);
        clear(formations);
        currentFormation = remaining;
        armies = populate(formations, models, remaining, surface, rig, {
          region: map.id,
          book,
          quality: detailTier,
          pen,
          hero: true,
        });
        poseEnd = end;
        pendingPose = first;
        dirty = true;
        await new Promise((done) =>
          setTimeout(done, Math.max(0, end - performance.now())),
        );
      }
    }
    terrainMode = !atTitle && !finale;
    const tag =
      (terrainMode ? "valley/" : "film/") +
      map.id +
      "/" +
      (s.frontier?.war.seed ?? "story") +
      "-" +
      (battle
        ? s.target
        : "map" +
          (s.realm ? JSON.stringify([s.day, s.realm.log, s.held,s.staff?.works,s.realm.sites.map(t=>[t.stock,t.damage,t.repairDue])]) : ""));
    if (tag !== active) {
      active = tag;
      zoom = 1;
      pan = [0, 0];
      lastBattle = null;
      pendingPose = 0;
      rankLayer=null;
      currentFormation = null;
      armyTag = "";
      peakParticles = 0;
      await build(s.target, s);
      startTime = performance.now();
      resize();
    } else if (terrainMode && !battle) {
      map = {
        ...map,
        sites: map.sites.map((v, i) => ({
          ...v,
          x: valley.region.sites[i].x,
          z: valley.region.sites[i].z,
        })),
      };
      valley.select(s.target, false, priorPhase === "report");
    }
    priorPhase = s.phase;
    preview();
    highlights.count = halos.count = romans.count = enemies.count = 0;
    markers = [];
    labels.replaceChildren();
    const now = performance.now(),
      things = [];
    const clips = battle
      ? cues(
          lastBattle,
          battle,
          events,
          now,
          settings,
          map.weather,
          burstOnGround,
        )
      : new Map();
    if (clips.size) {
      poseEnd =
        now +
        Math.max(
          1550,
          ...[...clips.values()].flat().map((c) => c.at + c.ms - now),
        );
      pendingPose = now;
    }
    if (!battle) {
      for (let p of map.sites) {
        let mode = route(s, p.i),
          owned = mode === "Roman",
          chosen = s.target === p.i,
          y = height(g, p.x, p.z);
        const size = terrainMode
          ? p.i % 10
            ? 1.22
            : 1.44
          : p.i % 10
            ? 0.6
            : 0.86;
        const raise = !!(
          prior &&
          s.phase === "report" &&
          s.report.win &&
          s.report.target === p.i
        );
        if (raise) {
          particles.burst(
            "celebration",
            p.x,
            y + 0.45,
            p.z,
            now + 160,
            "standard",
          );
          poseEnd = now + 1450;
          pendingPose = now;
        }
        things.push({
          key: p.i,
          actions:
            raise && settings.motion
              ? [{ kind: "raise", at: now, ms: settings.fast ? 368 : 865 }]
              : [],
          model: owned ? "rome" : "enemy",
          x: p.x - 0.286,
          y: terrainMode ? g.surfaceAt(p.x - 0.286, p.z) : y + 0.43,
          z: p.z,
          scale: size,
          yaw: 0.03,
        });
        if (chosen) ring(p.x, y + 0.115, p.z, size * 1.31, 0xffdf67);
        marker(
          terrainMode
            ? [p.x, y + size * 1.55, p.z]
            : [p.x, y + 0.09, p.z + 0.887],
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
        if(s.staff?.sights&(1<<p.i))markers.at(-1).node.dataset.reviewed="true";
      }
    } else {
      for (const c of choices.moves ?? []) {
        const [x, z] = point(c);
        stamp(highlights, x, 0.081, z, 1, c.charge ? 0xffdc7e : 0x9cded9);
        marker(
          [x, groundContact(g, x, z) + 0.082, z],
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
          target = choices.targets?.some((a) => a.unitId === u.id);
        stamp(own ? romans : enemies, x, 0.135, z, 1);
        ring(
          x,
          0.2,
          z,
          chosen || target ? 0.769 : 0.693,
          chosen ? 0xffda47 : target ? 0xff5126 : own ? 0xffc37d : 0x72d3ff,
        );
        marker(
          [x, groundContact(g, x, z) + 0.061, z + 0.693],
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
      }
      activeClips=settings.motion?clips:new Map();
      things.push(...unitsFor(battle, activeClips));
      lastBattle = battle;
    }
    const keyTag =
      tag + JSON.stringify(battle?.units.map(u=>u.strength))+ JSON.stringify(things.map((a) => [a.model, a.x, a.z, a.key]));
    if (armyTag !== keyTag || clips.size) {
      armyTag = keyTag;
      deploy(things);
    }
    roster = s.roster;
    stageFilm();
    redraw();
  }
  function stageFilm() {
    if (!rig || !map || !models) return;
    const token = finale ? map.id + "/" + finale : "";
    if (token === filmToken) return;
    filmToken = token;
    clear(pageant);
    guard = null;
    if (token) {
      guard = populate(
        pageant,
        models,
        overlook(pageant, rig, surface, finale, roster),
        surface,
        rig,
        { region: map.id, pen: filmPen, hero: true, quality: 2, book },
      );
    }
  }
  function unitsFor(board, clips) {
    const units = [];
    for (const u of board.units) {
      const actions = clips.get(u.id) ?? [],
        farewell = actions.find((a) => a.kind === "rout");
      if (!alive(u) && !farewell) continue;
      const [x, z] = point(u);
      for (const j of [0])
        units.push({
          actions,
          key: u.id + j,
          model: u.side + u.type,
          x: x + j * 0.252,
          y: groundContact(g, x, z) + 0.012,
          walkHeight: g.chart.land
            ? (a, b) => groundContact(g, a, b) + 0.132
            : null,
          z,
          scale: u.type === "heavy" ? 0.46 : 0.39,
          yaw: u.side === "attacker" ? Math.PI : 0,
          retired: farewell ? farewell.at + farewell.ms : 0,
        });
    }
    return units;
  }
  // Do not stack idle frames behind a cold shader or a slow WebGL driver.
  // Poll without blocking. A pending command or camera move always wins.
  const gl = renderer.backend.isWebGLBackend ? renderer.getContext() : null;
  let submittedFrame;
  function animate(now) {
    raf = requestAnimationFrame(animate);
    if (building || atTitle) return;
    if (rider) {
      if (!document.hidden && rider.frame(now)) {
        const { memory, render } = renderer.info;
        metrics = {
          geometries: memory.geometries,
          textures: memory.textures,
          calls: render.drawCalls,
          triangles: render.triangles,
          resolution: [canvas.width, canvas.height],
        };
      }
      return;
    }
    if (!active || !rig || document.hidden || !w || !h) return;
    const cinema = finale,
      elapsed = now - last;
    if (!cinema && terrainMode && !marching) {
      if (held.size && !document.querySelector("dialog[open]")) {
        const axis = (a, b) => Number(held.has(a)) - Number(held.has(b));
        const dt = Math.min(0.08, elapsed * 0.001);
        const speed = basis * h * dt * (held.has("shift") ? 1.1 : 0.55);
        valley.pan(axis("d", "a") * speed, axis("s", "w") * speed);
        valley.orbit(axis("q", "e") * dt * 1.45, axis("f", "v") * dt);
        redraw();
      } else if (valley.moving) redraw();
    }
    const playing = settings.motion && now < poseEnd;
    if (document.querySelector("dialog[open]") && !dirty && !playing && !valley.moving && elapsed<220)return;
    if (
      !dirty &&
      (!settings.motion || elapsed < (playing ? 12 : low ? 31 : 15))
    )
      return;
    if (submittedFrame) {
      if (
        !dirty && !playing && !marching &&
        gl.clientWaitSync(submittedFrame, 0, 0) === gl.TIMEOUT_EXPIRED
      ) return;
      gl.deleteSync(submittedFrame);
      submittedFrame = null;
    }
    if (last && settings.motion && elapsed > 0 && !document.querySelector("dialog[open]")) {
      recentMs = 0.9 * recentMs + 0.1 * Math.min(450, elapsed);
      samples = recentMs > 45 ? samples + 1 : 0;
      cool = recentMs < 36 ? cool + 1 : 0;
      if (
        ((samples >= 10 || (samples >= 4 && recentMs > 110)) && !low) ||
        (cool > 100 && low)
      ) {
        low = !low;
        samples = cool = 0;
        skin = low ? 0.85 : 1;
        resize();
      }
    }
    last = now;
    dirty = false;
    pageant.visible = cinema;
    actors.visible = formations.visible = !cinema;
    labels.hidden = cinema;
    if (cinema)
      frameCamera(film, w / h, settings.motion ? now * 0.001 : 0, finale);
    if (cinema) {
      scene.fog.near = 5;
      scene.fog.far = rig.fog > 0.01 ? 32 : 45;
    }
    // Keep the lightweight path able to recover after sustained good frames.
    // Cull the remote sky and water when the battle basin covers the viewport.
    const closeBattle =
      !cinema && !!battle && w / h > 0.72 && w / h < 1.86 && zoom >= 1;
    if (water) water.visible = !closeBattle;
    if (clouds) clouds.visible = cinema;
    if (cinema)
      breeze?.(settings.motion ? now * 0.001 : 0, low || !settings.detail);
    if (cinema)
      mist?.(settings.motion ? now : 0, cinema, low || !settings.detail);
    if (settings.motion) {
      if (cinema) guard?.update(now);
      else {
        // If shader compilation stalled, keep the first readable pose.
        // Subsequent frames remain in wall time so the turn never waits.
        const pose = pendingPose
          ? Math.min(now, pendingPose + (settings.fast ? 105 : 210))
          : now;
        armies?.update(pose);
        if(playing||pendingPose||rankSettling)rankLayer?.update(pose);
        rankSettling=playing;
        pendingPose = 0;
      }
      if (!low || playing || now - settle > 115) {
        settle = now;
        city?.update(now);
        if (traffic) traffic(now, low);
        particles.update(now, low);
        if (clouds) clouds.rotation.y = Math.sin(now * 0.00012) * 0.14;
        if (wind) {
          const v = wind.geometry.attributes.position;
          for (let i = 0; i < v.count; i++)
            v.setY(
              i,
              6 -
                ((i * 1.13 + now * (map.weather === "rain" ? 0.007 : 0.00075)) %
                  6),
            );
          v.needsUpdate = true;
          wind.position.x = Math.sin(now * 0.00061);
        }
        if (cinema) current?.(now * 0.001);
        if (water && !battle) {
          water.position.y = Math.sin(now * 0.0017) * 0.017;
          water.material.userData.flow?.value.set(
            now * 0.000017,
            now * 0.000011,
          );
        }
      }
      shadows.frame(now, low, playing);
    }
    peakParticles = Math.max(peakParticles, particles.count());
    const submitted = performance.now();
    if (!cinema && terrainMode) valley.draw(now, low || !settings.detail);
    else renderer.render(scene, cinema ? film : view);
    if (gl && settings.motion && !cinema)
      submittedFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    metrics = {
      submitMs: +(performance.now() - submitted).toFixed(2),
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      calls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
      variants: city?.count,
      instances: city?.parts,
      frameMs: settings.motion ? +recentMs.toFixed(1) : null,
      limited: low,
      zoom,
      preview: actors.children[0].count,
      armyBases: [romans.count, enemies.count],
      province: g.chart.site ?? null,
      crossings: g.chart.cells.filter((c) => c.type === "bridge").length,
      particles: particles.count(),
      peakParticles,
      detailTier,
      resolution: [canvas.width, canvas.height],
      land: battle?.land
        ? [
            battle.land.key,
            Math.min(...battle.land.cells.map((c) => c.h)),
            Math.max(...battle.land.cells.map((c) => c.h)),
          ]
        : null,
      screen: cinema ? "film" : battle ? "battle" : "map",
    };
  }
  const available = () =>
    terrainMode &&
    !building &&
    !marching &&
    !rider &&
    !atTitle &&
    !document.querySelector("dialog[open]");
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  const pointers = new Map();
  const span = () => {
    const [a, b] = [...pointers.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (!available()) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = {
      x: e.clientX,
      y: e.clientY,
      turn: e.button === 2 || e.shiftKey,
      moved: pointers.size > 1,
    };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!available()) return;
    const p = pointers.get(e.pointerId);
    if (!drag || !p) {
      if (!battle && e.pointerType === "mouse") {
        const i = valley.pickRegion(e.offsetX / w, e.offsetY / h);
        if (i !== dragHover) {
          dragHover = i;
          valley.hover(i);
          dirty = true;
        }
      }
      return;
    }
    const old = span(),
      dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (Math.hypot(p.x - drag.x, p.y - drag.y) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (old > 0 && span() > 0) {
      valley.zoomBy(span() / old, w / h);
      valley.orbit(-dx * 0.003, dy * 0.002);
    } else if (drag.turn) valley.orbit(-dx * 0.006, dy * 0.005);
    else valley.pan(-dx * basis, -dy * basis * tiltScale);
    redraw();
    detailCheck();
  });
  let dragHover;
  canvas.addEventListener("pointerleave", () => {
    dragHover = undefined;
    valley.hover(null);
    dirty = true;
  });
  canvas.addEventListener("pointerup", (e) => {
    pointers.delete(e.pointerId);
    if (available() && drag && !drag.moved && !drag.turn) {
      let best = battle
          ? Math.max(20, (0.69 * valley.field.scale) / basis)
          : 30,
        cmd;
      for (const m of markers) {
        if (m.node.hidden) continue;
        const [x, y] = m.screen;
        const d = Math.hypot(x - e.offsetX, y - e.offsetY);
        if (d < best) {
          best = d;
          cmd = m.node.dataset.pick;
        }
      }
      if (cmd === undefined && !battle) {
        const site = valley.pickRegion(e.offsetX / w, e.offsetY / h, true);
        if (Number.isInteger(site)) cmd = site;
        else if (site) redraw();
      }
      if (cmd !== undefined) {
        if (!battle) valley.select(+cmd, true);
        select(cmd);
      }
    }
    if (!pointers.size) drag = null;
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
    pointers.clear();
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!available()) return;
      e.preventDefault();
      valley.zoomBy(Math.exp(-e.deltaY * 0.0013), w / h);
      redraw();
      detailCheck();
    },
    { passive: false },
  );
  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (
      !available() ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !(
        ["w", "a", "s", "d", "q", "f", "v", "shift"].includes(k) ||
        (!battle && k === "e")
      )
    )
      return;
    held.add(k);
  });
  document.addEventListener("keyup", (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => held.clear());
  document.addEventListener("visibilitychange", () => {
    last = 0;
    if (document.hidden) {
      particles.reset(scenery);
      pendingPose = 0;
    }
    dirty = true;
  });
  resize();
  raf = requestAnimationFrame(animate);
  return {
    title(on) {
      atTitle = on;
      cancelAnimationFrame(raf);
      if (submittedFrame) gl.deleteSync(submittedFrame);
      submittedFrame = null;
      if (!on) raf = requestAnimationFrame(animate);
      held.clear();
      last = 0;
      labels.hidden = on;
      startTime = on ? -9999 : performance.now();
      sun.shadow.needsUpdate = true;
      dirty = true;
    },
    show,
    async ride(options) {
      if (rider || battle || atTitle) throw Error("The march is underway");
      drag = null;
      held.clear();
      building = true;
      try {
        rider = await createRide({
          game: engine.n.campaign,
          map,
          rig,
          surface,
          models,
          book,
          renderer,
          canvas,
          holder,
          clear,
          settings,
          sound,
          shared: valley.ride(),
          ...options,
        });
      } catch (e) {
        valley.returnFromRide();
        throw e;
      } finally {
        building = false;
      }
      resize();
      renderer.shadowMap.needsUpdate = true;
    },
    dismount() {
      const active = rider;
      rider = null;
      active?.close();
      if (active) valley.returnFromRide();
      sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
      dirty = true;
      resize();
    },
    march,
    preview,
    resize,
    focus,
    locate(i) {
      if (available()) {
        valley.select(i, true);
        redraw();
      }
    },
    inspect(x, z) {
      if (terrainMode && !battle) {
        if (zoom > 1.3) valley.zoomBy(0, w / h);
        else
          valley.select(+labels.querySelector(".selected")?.dataset.pick, true);
        redraw();
        return;
      }
      if (zoom >= 3.1 && Math.hypot(x - pan[0], z - pan[1]) < 0.55)
        focus(0, 0, 1);
      else focus(x, z, 3.28);
    },
    zoom(factor) {
      if (available()) {
        valley.zoomBy(factor, w / h);
        redraw();
        detailCheck();
      }
    },
    turn(delta) {
      if (available()) {
        valley.orbit(delta, 0);
        redraw();
      }
    },
    stats: () => ({
      provider: renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL2",
      models: Object.keys(models ?? {}).length,
      sculpted: book?.hero.size ?? 0,
      playModels: book?.play.size ?? 0,
      distantTrees: book?.far.size ?? 0,
      ...(atTitle ? {screen: "title", triangles: 0, calls: 0, detailTier, resolution: [canvas.width, canvas.height]} : metrics),
      ...(!atTitle && terrainMode ? { world: valley.stats(), soldiers:(rankLayer?.count()??0)+reliefCount, reserves:reliefCount } : {}),
      ...(rider ? { screen: "ride", ride: rider.stats() } : {}),
    }),
  };
}
