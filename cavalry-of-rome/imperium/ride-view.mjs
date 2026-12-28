import * as T from "../vendor/graphics.mjs";
import { populate } from "./battalions.mjs";
import { meadow } from "./meadow.mjs";
import { climates } from "./atelier.mjs";
import {
  streamDistricts,
  crossings,
  waterAt,
  rideSlot,
  startAt,
  ground,
} from "./riding.mjs";
import { route, mapFor } from "./war.mjs";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const radians = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const spacing = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function tileGeometry(data, patch) {
  const { frames, home } = patch;
  const palette = Object.fromEntries(
    Object.entries(climates).map(([id, colors]) => [
      id,
      colors.map((c) => new T.Color(c)),
    ]),
  );
  const sea = new T.Color("#36828a");
  const halfX = home ? 153 : 88,
    halfZ = home ? 130.5 : 64;
  const { x, z, h, n, normal, trail, delta } = data,
    w = n + 1;
  const [leaf, straw, cliff] = [new T.Color(), new T.Color(), new T.Color()];
  const earth = new T.Color("#dbba80"),
    sand = new T.Color("#b37c50"),
    track = new T.Color(),
    stone = new T.Color("#f1eddd");
  const geo = new T.BufferGeometry(),
    pos = [],
    indices = [],
    rgb = [],
    uv = [];
  const current = [leaf, straw, cliff],
    tint = new T.Color();
  function blend(colors, w) {
    for (let m = 0; m < 3; m++) {
      current[m].r += colors[m].r * w;
      current[m].g += colors[m].g * w;
      current[m].b += colors[m].b * w;
    }
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const k = i + j * w,
        a = x + i * delta,
        b = z + j * delta,
        y = h[k],
        slope = normal[3 * k + 1];
      pos.push(i * delta, y, j * delta);
      uv.push(i / n, j / n);
      const gx = a + (home?.x ?? 0) * 306,
        gz = b + (home?.z ?? 0) * 261;
      const grain =
        0.14 * Math.sin(gx * 1.25 + gz * 0.54) +
        0.05 * Math.cos(gz * 3.85 + gx * 3.7);

      current.forEach((c) => c.setRGB(0, 0, 0));
      let total = 0,
        dry = 0;
      for (const f of frames) {
        const ratio =
          clamp((halfX + 7 - Math.abs(f.x - a)) / 14, 0, 1) *
          clamp((halfZ + 7 - Math.abs(f.z - b)) / 14, 0, 1);
        if (ratio > 0) {
          blend(palette[f.biome], ratio);
          if (f.biome === "desert") dry += ratio;
          total += ratio;
        }
      }
      if (total < 1) blend(palette.olive, 1 - total);
      tint
        .copy(leaf)
        .lerp(
          straw,
          clamp(
            0.47 + 0.25 * Math.cos(gx * 0.49 - gz * 0.34) + grain,
            0.03,
            0.98,
          ),
        )
        .lerp(cliff, clamp((0.96 - slope) * 3.1, 0, 0.86));
      const mountain = frames.find(
        (f) =>
          f.biome === "alpine" &&
          Math.abs(f.x - a) < halfX &&
          Math.abs(f.z - b) < halfZ,
      );
      if (mountain)
        tint.lerp(
          stone,
          clamp((y + 1.15) * 0.24 + grain, 0.03, 0.78) *
            clamp(
              Math.min(
                halfX - Math.abs(mountain.x - a),
                halfZ - Math.abs(mountain.z - b),
              ) / 8,
              0,
              1,
            ),
        );
      tint
        .lerp(track.copy(earth).lerp(sand, dry), trail[k] * 0.94)
        .multiplyScalar(1 + grain * 0.2);
      if (data.water[k]) tint.copy(sea).multiplyScalar(1 + grain * 0.8);
      rgb.push(tint.r, tint.g, tint.b);
      if (i < n && j < n)
        indices.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
    }
  for (const [name, a, stride] of [
    ["position", pos, 3],
    ["normal", normal, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(a, stride));
  geo.setIndex(indices);
  return geo;
}
function pageKey(tx, tz) {
  return tx + "," + tz;
}
export async function createRide({
  game,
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
  state,
  storage,
  exit,
  relocate,
  carry,
}) {
  const world = await game.ridingGround(),
    cfg = world.profile;
  const origin =
    world.sites.find((s) => s.i === state.target) || world.sites[0];
  const slot = rideSlot(state),
    p = startAt(origin);
  const stream = streamDistricts(game, world),
    gates = crossings(world, map);
  const settled = !!state.frontier?.outcome;
  const routes = world.sites.map((s) => route(state, s.i));
  let course = origin,
    heading = Math.PI - p.yaw;
  try {
    const data = relocate ? null : JSON.parse(storage?.getItem(slot));
    if (
      data?.key === world.key &&
      data.revision === cfg.revision &&
      ["x", "z", "yaw", "distance", "pitch", "travel"].every(
        (k) => Number.isFinite(data[k]) && Math.abs(data[k]) < 1e8,
      )
    ) {
      for (const k of Object.keys(p)) p[k] = data[k];
      p.distance = clamp(p.distance, 3.6, 14);
      p.pitch = clamp(p.pitch, 0.26, 1.24);
      heading = Math.PI - p.yaw;
      const dest = data.bearing;
      if (
        dest &&
        typeof dest.name === "string" &&
        dest.name.length <= 100 &&
        [dest.x, dest.z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e8)
      )
        course = { x: dest.x, z: dest.z, name: dest.name };
    }
  } catch {}
  if (carry) {
    for (const k of Object.keys(p)) p[k] = carry[k];
    heading = Math.PI - p.yaw;
  }
  if (settled)
    course = gates.find((g) => spacing(g, course) < 0.01) ?? gates[0];
  let open = true,
    active = "",
    previous = 0,
    traffic = null,
    lastDraw = 0,
    lastSound = 0,
    stamp = 0,
    stale = true,
    loading = false,
    rebuilt = 0;
  const scene = new T.Scene(),
    view = new T.PerspectiveCamera(49, 1, 0.046, 65);
  scene.fog = new T.Fog(rig.fogTint, 10, 30);
  scene.background = new T.Color(rig.fogTint);
  const sky = new T.HemisphereLight(),
    sun = new T.DirectionalLight(),
    rim = new T.DirectionalLight();
  scene.add(sun, sky, rim, sun.target);
  for (const l of rig.lights) {
    const light = { sky, sun, rim }[l.id];
    light.color.set(l.color);
    light.intensity = l.intensity;
    if (l.position) light.position.set(...l.position);
    if (l.metadata.ground) light.groundColor.set(l.metadata.ground);
  }
  const day = sun.position.clone().normalize().multiplyScalar(22);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
    near: 1,
    far: 55,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.017;
  sun.shadow.autoUpdate = false;
  const pages = new Map(),
    terrain = new T.Group(),
    props = new T.Group(),
    company = new T.Group();
  scene.add(terrain, props, company);
  const soil = surface(rig.materials.soil, { vertexColors: true });
  const pen = T.uniform(0.95);
  const part = (group, values, hero = false) =>
    populate(group, models, values, surface, rig, {
      region: map.id,
      book,
      pen,
      hero,
      quality: hero ? 2 : 1,
    });
  const ix = (v) => Math.floor(v / cfg.size),
    at = (x, z) => pages.get(pageKey(ix(x), ix(z)));
  const height = (x, z) => {
    const tile = at(x, z);
    return tile ? ground(tile.mesh, x, z) : null;
  };
  // Apply the same sight line to paint and hulls. Keep each full shadow caster,
  // even when a crown between the lens and the saddle would hide the rider.
  const eye = T.uniform(new T.Vector3()),
    focus = T.uniform(new T.Vector3());
  const sight = focus.sub(eye),
    center = T.attribute("rideCenter", "vec4"),
    relative = center.xyz.sub(eye);
  const depth = relative.dot(sight).div(sight.dot(sight).max(0.01));
  const along = depth.clamp(0, 1);
  const gap = relative.sub(sight.mul(along)).length();
  const sightMask = depth
    .greaterThan(1.02)
    .or(gap.greaterThan(along.mul(0.66).add(center.w)));
  const fullShadow = T.float(1).greaterThan(0);
  let flowers;
  let pending = [],
    desired = new Set();
  function arrange() {
    const cx = ix(p.x),
      cz = ix(p.z),
      key = pageKey(cx, cz);
    if (key === active) return;
    active = key;
    desired = new Set();
    pending = [];
    for (let j = -cfg.radius; j <= cfg.radius; j++)
      for (let i = -cfg.radius; i <= cfg.radius; i++) {
        const tx = cx + i,
          tz = cz + j,
          k = pageKey(tx, tz);
        desired.add(k);
        if (!pages.has(k) && loading !== k)
          pending.push({ tx, tz, k, rank: i * i + j * j });
      }
    pending.sort((a, b) => a.rank - b.rank);
    for (const [k, t] of pages)
      if (!desired.has(k)) {
        terrain.remove(t.node);
        t.node.geometry.dispose();
        pages.delete(k);
      }
  }
  async function fill() {
    if (!pending.length || loading || !open) return;
    loading = pending[0].k;
    try {
      const { tx, tz, k } = pending.shift();
      const patch = await stream.prepare(tx, tz);
      const { mesh, places } = await game.rangeTile(patch);
      if (!open || !desired.has(k)) return;
      const node = new T.Mesh(tileGeometry(mesh, patch), soil);
      node.position.set(mesh.x, 0, mesh.z);
      node.receiveShadow = true;
      terrain.add(node);
      pages.set(k, { node, mesh, places });
      rebuilt++;
      stale = true;
      if (!pending.length) plant();
    } finally {
      loading = false;
    }
  }
  function plant() {
    clear(props);
    const values = [];
    const cx = (ix(p.x) + 0.5) * cfg.size,
      cz = (ix(p.z) + 0.5) * cfg.size;
    for (const { places } of pages.values())
      for (const v of places) {
        if (Math.hypot(v.x - cx, v.z - cz) > 38) continue;
        values.push(
          v.flag === undefined
            ? v
            : {
                ...v,
                model:
                  v.region === world.frame.id && state.held.includes(v.flag)
                    ? "rome"
                    : "enemy",
              },
        );
      }
    for (const gate of gates) {
      const y = height(gate.x, gate.z);
      if (y !== null)
        values.push({
          model: "rome",
          scale: 0.82,
          x: gate.x,
          y,
          z: gate.z,
          yaw: 0,
        });
    }
    traffic = part(props, values);
    // Test the complete instance, including its outline. Cutting individual
    // fragments would leave the stump of a foreground tree below the horse.
    const bounds = new Map();
    for (const item of props.children) {
      if (item.isInstancedMesh) {
        const matrix = item.instanceMatrix;
        if (!bounds.has(matrix)) {
          item.geometry.computeBoundingBox();
          const box = item.geometry.boundingBox,
            extents = box.getSize(new T.Vector3());
          const positions = new Float32Array(item.count * 4);
          for (let i = 0; i < item.count; i++) {
            const a = matrix.array,
              k = i * 16;
            const scale = Math.hypot(a[k + 4], a[k + 5], a[k + 6]);
            positions.set(
              [
                a[k + 12],
                a[k + 13] + scale * (box.min.y + extents.y * 0.54),
                a[k + 14],
                Math.min(
                  1.5,
                  Math.max(extents.x, extents.z, extents.y * 0.65) *
                    0.51 *
                    scale,
                ),
              ],
              i * 4,
            );
          }
          bounds.set(matrix, new T.InstancedBufferAttribute(positions, 4));
        }
        item.geometry.setAttribute("rideCenter", bounds.get(matrix));
        item.material.maskNode = sightMask;
        item.material.maskShadowNode = fullShadow;
      }
    }
    const stems = [];
    for (const { mesh } of pages.values()) {
      const { n, h, x, z, delta, trail, water } = mesh;
      if (Math.hypot(x + 8 - cx, z + 8 - cz) > 34) continue;
      for (let j = 1 - ((world.home?.z ?? 0) & 1); j < n; j += 2)
        for (let i = 1; i < n; i += 2) {
          const index = j * (n + 1) + i,
            a = x + i * delta,
            b = z + j * delta;
          const gx = a + (world.home?.x ?? 0) * 306,
            gz = b + (world.home?.z ?? 0) * 261;
          const scatter = Math.sin(gx * 57.14 + gz * 27.285) * 17463.435;
          const t = scatter - Math.floor(scatter);
          if (
            water[index] ||
            trail[index] > 0.031 ||
            t > 0.29 + 0.23 * Math.sin(gx * 1.9 + gz) * Math.cos(gz - 0.71 * gx)
          )
            continue;
          if (Math.hypot(a - cx, b - cz) > 22) continue;
          stems.push([
            a,
            h[index] - 0.012,
            b,
            0.13 + 0.15 * t,
            t < 0.024 ? 2 : 0,
          ]);
        }
    }
    flowers = meadow(
      props,
      stems,
      stream.here(p.x, p.z)?.biome ?? world.biome,
      world.seed,
    );
    sun.shadow.needsUpdate = true;
  }
  arrange();
  try {
    while (pending.length) await fill();
  } catch (err) {
    clear(scene);
    soil.dispose();
    throw err;
  }
  const unit = {
    key: "scout",
    model: "attackerheavy",
    x: p.x,
    z: p.z,
    y: height(p.x, p.z),
    scale: 0.85,
    variant: 0,
    yaw: heading,
    ride: { speed: 0, travel: p.travel },
  };
  const guard = part(company, [unit], true);
  // Ground-conforming contact under the hooves, also available with dynamic shadows off.
  const clay = document.createElement("canvas");
  clay.width = clay.height = 64;
  const ctx = clay.getContext("2d"),
    falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "rgba(30,16,15,.8)");
  falloff.addColorStop(0.55, "rgba(50,25,15,.38)");
  falloff.addColorStop(1, "rgba(30,20,10,0)");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const contact = new T.CanvasTexture(clay),
    shadow = new T.Mesh(
      new T.PlaneGeometry(1.38, 2.16, 8, 12).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: contact,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
  scene.add(shadow);
  shadow.frustumCulled = false;
  const verts = shadow.geometry.attributes.position;
  function stampShadow(y) {
    shadow.position.set(p.x, y, p.z);
    shadow.rotation.y = heading;
    const a = Math.cos(heading),
      b = Math.sin(heading);
    for (let i = 0; i < verts.count; i++) {
      const x = verts.getX(i),
        z = verts.getZ(i);
      verts.setY(
        i,
        (height(p.x + a * x + b * z, p.z + a * z - b * x) ?? y) - y + 0.023,
      );
    }
    verts.needsUpdate = true;
  }
  const ui = document.createElement("div");
  ui.id = "road-view";
  ui.innerHTML = `<div class="ride-bar"><button data-return>‹ Map</button><button data-bearing title="Turn toward the waypoint"><span>↑</span><b></b><small></small></button><button data-chart aria-expanded="false" aria-controls="ride-chart">Atlas</button></div>
 <section id="ride-chart" aria-label="Choose a riding destination" hidden>
   <div><strong>Set a bearing</strong><button data-hide>Close</button></div>
   <p>Follow the arrow on horseback. Only the active campaign can issue orders.</p>
   <h3 data-current></h3><div class="stops"></div>
   <h3 data-route></h3><div class="regions"></div>
 </section>
 <div class="ride-place"></div><div class="ride-legend">WASD or arrows to ride · Drag to look · Shift to gallop · E for orders</div>
 <div class="ride-stick" role="group" aria-label="Drag to ride"><i></i></div>
 <div class="ride-actions"><button data-run aria-pressed="false">Gallop</button><button data-order></button><button data-enter></button></div>
 <div class="ride-lens"><button data-next title="Next waypoint" aria-label="Next waypoint">›</button><button aria-label="Closer" data-closer>+</button><button aria-label="Wider" data-wider>−</button></div>`;
  holder.append(ui);
  const find = (q) => ui.querySelector(q);
  const held = new Set(),
    events = new AbortController(),
    listen = (el, event, fn, options = {}) =>
      el.addEventListener(event, fn, { ...options, signal: events.signal });
  let stick = [0, 0],
    fast = false,
    drag = null,
    stickID = null,
    near = null,
    dirty = true;
  const set = (selector, value) => {
    const e = find(selector);
    if (e.textContent !== value) e.textContent = value;
  };
  const save = () => {
    try {
      storage?.setItem(
        slot,
        JSON.stringify({
          ...p,
          key: world.key,
          revision: cfg.revision,
          bearing: { x: course.x, z: course.z, name: course.name },
        }),
      );
    } catch {}
  };
  function orders() {
    near = null;
    const current = stream.here(p.x, p.z);
    const inside = current === world;
    for (const s of current?.sites ?? []) {
      const d = spacing(s, p);
      if (d < cfg.contact && (!near || d < spacing(near, p))) near = s;
    }
    const gate = gates.find((g) => spacing(g, p) < 4);
    const localName = current?.frame.name ?? "Wild country";
    const dir = radians(Math.atan2(course.x - p.x, p.z - course.z) - p.yaw);
    find("[data-bearing] span").style.transform = "rotate(" + dir + "rad)";
    set("[data-bearing] b", course.name);
    set(
      "[data-bearing] small",
      Math.round(spacing(course, p) * 58) + " m · " + localName,
    );
    set(
      ".ride-place",
      gate
        ? gate.name + " · " + gate.cost + " supply"
        : near
          ? near.name + " · " + (inside ? routes[near.i] : "Scouting")
          : localName,
    );
    const eligible =
      !settled &&
      inside &&
      near &&
      routes[near.i] === "Open" &&
      state.supply > 0 &&
      state.roster.length > 0;
    find("[data-enter]").hidden = !eligible && !(gate && settled);
    find("[data-order]").hidden = !near || !inside || settled;
    if (near) set("[data-order]", near.name + " · Orders");
    if (eligible)
      set(
        "[data-enter]",
        near.i === 10 && state.siege
          ? "Engage · " + state.siege.plan
          : "Engage · 1 day / 1 supply",
      );
    if (gate && settled)
      set("[data-enter]", "Cross " + gate.side + " · " + gate.cost + " supply");
    find("[data-next]").hidden = world.sites.length < 2;
  }
  const reset = () => {
    held.clear();
    drag = null;
    stickID = null;
    stick = [0, 0];
    find(".ride-stick i").style.transform = "";
  };
  const steer = () => {
    dirty = true;
    p.yaw = Math.atan2(course.x - p.x, p.z - course.z);
    stale = true;
  };
  const zoom = (f) => {
    p.distance = clamp(p.distance * f, 3.6, 14);
    stale = true;
  };
  const engage = () => {
    if (find("[data-enter]").hidden) return;
    const gate = gates.find((g) => spacing(g, p) < 4);
    if (gate && settled) exit("cross", gate.side, { ...p });
    else if (near && !settled) exit("march", near.i);
  };
  const intel = () => {
    if (near && !find("[data-order]").hidden) exit("intel", near.i);
  };
  function change() {
    const r = stream.here(p.x, p.z) ?? world;
    const points = settled ? gates : [...r.sites, ...gates];
    course =
      points[
        (points.findIndex((v) => spacing(v, course) < 0.01) + 1) % points.length
      ];
    steer();
    orders();
  }
  // The chart changes only the bearing. The campaign still owns all march orders.
  const chart = find("#ride-chart"),
    toggle = find("[data-chart]");
  let bearings = [];
  function hideChart() {
    chart.hidden = true;
    for (const el of ui.children) el.inert = false;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus({ preventScroll: true });
  }
  function plot() {
    if (!chart.hidden) return hideChart();
    reset();
    bearings = [];
    const here = stream.here(p.x, p.z);
    const local = here ?? world;
    set(
      "[data-current]",
      local.frame.name + (local === world ? " · Command" : " · Scouting"),
    );
    set(
      "[data-route]",
      world.home
        ? "Border roads · " + world.frame.name
        : innerWidth < 550
          ? "Theaters"
          : "Theaters · North ↑",
    );
    const pins = find(".stops"),
      atlas = find(".regions");
    pins.replaceChildren();
    atlas.replaceChildren();
    atlas.classList.toggle("compass", !world.home);
    function pin(list, place, label, selected) {
      const el = document.createElement("button");
      el.dataset.point = String(bearings.push(place) - 1);
      if (selected) el.setAttribute("aria-current", "location");
      el.textContent = label;
      const detail = document.createElement("small");
      const d = spacing(place, p) * 58;
      detail.textContent =
        d >= 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m";
      el.append(detail);
      list.append(el);
      return el;
    }
    for (const site of local.sites) pin(pins, site, site.name, site === near);
    if (world.home) {
      for (const g of gates) pin(atlas, g, g.name + " · " + g.cost + " supply");
      if (local !== world)
        pin(atlas, world.sites[0], "Return to " + world.frame.name);
    } else {
      cfg.frames.forEach(([u, v], chapter) => {
        const region = mapFor(chapter),
          camp = region.sites[0];
        const destination = {
          name: region.region,
          x: u * 176 + (camp.x * 385) / 58,
          z: v * 128 + (camp.z * 385) / 58,
        };
        const marker = pin(
          atlas,
          destination,
          region.region,
          chapter === here?.frame.chapter,
        );
        marker.style.gridArea = v + 2 + " / " + (u + 3);
      });
    }
    chart.hidden = false;
    for (const el of ui.children) if (el !== chart) el.inert = true;
    chart.scrollTop = 0;
    toggle.setAttribute("aria-expanded", "true");
    find("[data-hide]").focus({ preventScroll: true });
  }
  listen(toggle, "click", plot);
  listen(chart, "click", (e) => {
    if (e.target.closest("[data-hide]")) return hideChart();
    const item = e.target.closest("[data-point]");
    if (!item) return;
    course = bearings[Number(item.dataset.point)];
    hideChart();
    steer();
    orders();
  });
  listen(find("[data-return]"), "click", () => exit());
  listen(find("[data-enter]"), "click", engage);
  listen(find("[data-order]"), "click", intel);
  listen(find("[data-next]"), "click", change);
  listen(find("[data-bearing]"), "click", steer);
  listen(find("[data-closer]"), "click", () => zoom(0.82));
  listen(find("[data-wider]"), "click", () => zoom(1 / 0.82));
  listen(find("[data-run]"), "click", () => {
    fast = !fast;
    find("[data-run]").setAttribute("aria-pressed", String(fast));
  });
  listen(
    window,
    "keydown",
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "tab" || k === "enter" || k === " ") return;
      e.stopPropagation();
      e.preventDefault();
      if (k === "c" && !e.repeat) return plot();
      if (!chart.hidden) {
        if (k === "escape") hideChart();
        return;
      }
      held.add(k);
      if (!e.repeat) {
        if (k === "escape" || k === "m") exit();
        else if (k === "e") intel();
        else if (k === "n") change();
        else if (k === "f") steer();
        else if (k === "+" || k === "=") zoom(0.85);
        else if (k === "-") zoom(1.2);
      }
    },
    { capture: true },
  );
  listen(window, "keyup", (e) => held.delete(e.key.toLowerCase()));
  listen(window, "blur", reset);
  listen(window, "pagehide", save);
  listen(document, "visibilitychange", () => {
    reset();
    save();
    previous = 0;
    stale = true;
  });
  const joystick = find(".ride-stick");
  const deflect = (e) => {
    const b = joystick.getBoundingClientRect(),
      dx = e.clientX - b.left - b.width / 2,
      dz = e.clientY - b.top - b.height / 2;
    const length = Math.max(Math.hypot(dx, dz), b.width * 0.37);
    stick = [dx / length, dz / length];
    find(".ride-stick i").style.transform =
      "translate(" + stick[0] * 30 + "px," + stick[1] * 30 + "px)";
  };
  listen(joystick, "pointerdown", (e) => {
    stickID = e.pointerId;
    joystick.setPointerCapture(stickID);
    deflect(e);
  });
  listen(joystick, "pointermove", (e) => {
    if (e.pointerId === stickID) deflect(e);
  });
  listen(joystick, "lostpointercapture", () => {
    stickID = null;
    stick = [0, 0];
    find(".ride-stick i").style.transform = "";
  });
  listen(canvas, "pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  listen(canvas, "pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    p.yaw = radians(p.yaw + (e.clientX - drag.x) * 0.006);
    p.pitch = clamp(p.pitch + (e.clientY - drag.y) * 0.005, 0.26, 1.24);
    drag.x = e.clientX;
    drag.y = e.clientY;
    stale = true;
  });
  listen(canvas, "lostpointercapture", () => (drag = null));
  listen(
    canvas,
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.001));
    },
    { passive: false },
  );
  function blocked(x, z) {
    const b = at(x, z);
    if (!b) return true;
    const region = stream.here(x, z);
    if (
      region &&
      waterAt(region.sites, x, z) &&
      !waterAt(region.sites, p.x, p.z)
    )
      return true;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const t = pages.get(pageKey(ix(x) + i, ix(z) + j));
        if (!t) continue;
        // A mount restored beside a changed obstacle may move out, never further in.
        if (
          t.places.some((v) => {
            if (!v.r) return false;
            const distance = Math.hypot(v.x - x, v.z - z);
            return distance < v.r + 0.08 && distance <= spacing(v, p);
          })
        )
          return true;
      }
    return false;
  }
  function move(dt) {
    const down = (a, b) => Number(held.has(a) || held.has(b));
    const turn = down("l", "x") - down("j", "q");
    p.yaw = radians(p.yaw + turn * dt * 1.9);
    const x = stick[0] + down("d", "arrowright") - down("a", "arrowleft"),
      z = stick[1] + down("s", "arrowdown") - down("w", "arrowup");
    const v = Math.hypot(x, z);
    unit.ride.speed = 0;
    if (v < 0.05) return !!turn;
    const speed = fast || held.has("shift") ? cfg.gallop : cfg.walk;
    const yaw = p.yaw + Math.atan2(x, -z);
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw);
    heading += radians(Math.PI - yaw - heading) * Math.min(1, dt * 15);
    let dist = 0;
    for (let left = dt * speed * Math.min(1, v); left > 0; left -= 0.085) {
      const step = Math.min(left, 0.085);
      const a = p.x,
        b = p.z;
      if (!blocked(a + dx * step, b + dz * step)) {
        p.x += dx * step;
        p.z += dz * step;
      } else if (dx && !blocked(a + dx * step, b)) p.x += dx * step;
      else if (dz && !blocked(a, b + dz * step)) p.z += dz * step;
      dist += Math.hypot(p.x - a, p.z - b);
    }
    p.travel += dist;
    unit.ride.travel = p.travel;
    unit.ride.speed = dt ? clamp(dist / dt / 5, 0, 1) : 0;
    arrange();
    return true;
  }
  function frame(now) {
    const dt = previous
      ? Math.min(0.128, Math.max(0, (now - previous) * 0.001))
      : 0;
    previous = now;
    if (pending.length && !loading)
      fill().catch((err) => {
        console.error(err);
        exit();
      });
    const running = unit.ride.speed > 0;
    const moved = move(dt) || running,
      w = holder.clientWidth,
      h = holder.clientHeight;
    if (!h || !w) return;
    if (moved) dirty = true;
    if (
      !moved &&
      !stale &&
      (!settings.motion || now - lastDraw < 40) &&
      view.aspect === w / h
    )
      return;
    const y = height(p.x, p.z);
    if (y === null) return;
    lastDraw = now;
    stale = false;
    unit.x = p.x;
    unit.z = p.z;
    unit.y = y;
    unit.yaw = heading;
    stampShadow(y);
    guard.update(settings.motion ? now : 0);
    if (settings.motion) {
      traffic?.update(now);
      flowers?.(now * 0.001, false);
    }
    if (dirty && now - stamp > 500) {
      save();
      stamp = now;
      dirty = false;
    }
    if (unit.ride.speed > 0.2 && now - lastSound > 440) {
      lastSound = now;
      sound.play("hoof");
    }
    const dx = Math.sin(p.yaw),
      dz = -Math.cos(p.yaw);
    view.aspect = w / h;
    view.updateProjectionMatrix();
    const range = Math.cos(p.pitch) * p.distance;
    let lift = Math.sin(p.pitch) * p.distance;
    for (let k = 1; k <= 12; k++) {
      const f = k / 12;
      const g = height(p.x - dx * range * f, p.z - dz * range * f);
      if (g !== null) lift = Math.max(lift, (g - y + 0.23) / f);
    }
    view.position.set(p.x - dx * range, y + lift + 0.64, p.z - dz * range);
    view.lookAt(
      p.x + dx * p.distance * 0.16,
      y + 0.5,
      p.z + dz * p.distance * 0.16,
    );
    eye.value.copy(view.position);
    focus.value.set(p.x, y + 0.87, p.z);
    sun.target.position.set(p.x, y, p.z);
    sun.position.copy(sun.target.position).add(day);
    if (moved || sun.shadow.needsUpdate || settings.motion) {
      sun.shadow.needsUpdate = true;
      renderer.shadowMap.needsUpdate = true;
    }
    orders();
    renderer.render(scene, view);
    return true;
  }
  orders();
  return {
    frame,
    resize() {
      stale = true;
    },
    stats: () => ({
      x: p.x,
      z: p.z,
      y: unit.y,
      yaw: p.yaw,
      pitch: p.pitch,
      distance: p.distance,
      travel: p.travel,
      tiles: pages.size,
      pending: pending.length,
      created: rebuilt,
      tile: active,
      site: near?.i,
      goal: course.i,
      region: world.key,
      district: stream.here(p.x, p.z)?.frame.id,
      regionCount: stream.regions.size,
      props: traffic?.parts,
      ready: lastDraw > 0,
    }),
    close() {
      open = false;
      save();
      reset();
      events.abort();
      ui.remove();
      contact.dispose();
      sun.shadow.dispose();
      clear(scene);
    },
  };
}
