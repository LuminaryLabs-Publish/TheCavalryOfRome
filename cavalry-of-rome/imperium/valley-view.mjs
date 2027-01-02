import * as T from "../vendor/graphics.mjs";
import { toWorld, rotation, nearest } from "./valley-space.mjs";
import { structures } from "./valley-stream.mjs";
import { grid } from "./valley-roads.mjs";
import { frontierGround } from "./valley-frontier.mjs";

import { provinceTraffic } from "./settlement-view.mjs";

const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
const vec = (...a) => new T.Vector3(...a);

export function valleyView(engine, docs, renderer, settings, surface, clear) {
  const camera = new T.PerspectiveCamera(60, 1, 0.035, 385);
  const table = new T.Group(),
    lines = new T.Group();
  const aim = vec(),
    at = vec(),
    light = vec(),
    ray = new T.Raycaster();
  let land,
    region,
    field,
    token,
    home,
    flight,
    first = true,
    lastShadow = 0;
  let yaw = 0,
    pitch = 0.72,
    range = 50,
    baseRange = 50,
    mode = "overlook",
    last = 0,
    selected;
  const focus = vec();
  let chapter = -1;
  function start(duration) {
    if (first || !settings.motion || settings.fast) {
      flight = null;
      return;
    }
    flight = {
      pos: camera.position.clone(),
      quat: camera.quaternion.clone(),
      start: performance.now(),
      duration,
    };
  }
  function look(x, z, d, angle = yaw, tilt = pitch) {
    const v = land.limit;
    x = clamp(x, -v, v);
    z = clamp(z, -v, v);
    focus.set(x, land.height(x, z) ?? 0, z);
    range = clamp(d, field ? 3 * field.scale : 3, land.atlas ? 239 : 136);
    yaw = angle;
    pitch = clamp(tilt, 0.19, 1.54);
  }
  function reset(aspect) {
    if (field) {
      const d = Math.max(17.3, 18.8 / aspect) * field.scale;
      look(field.x, field.z, d, rotation(field), 1.16);
      baseRange = d;
    } else if (chapter === 0 && land.atlas) {
      const [x, y, z] = land.spec.first.map((a) => a / land.spec.unit);
      const d = y / Math.sin(0.72),
        dx = Math.sin(0.08) * Math.cos(0.72),
        dz = Math.cos(0.08) * Math.cos(0.72);
      look(x - dx * d, z - dz * d, d, 0.08, 0.72);
      focus.y = 0;
      baseRange = d;
    } else {
      const a = region.sites[1];
      baseRange = land.atlas ? 42 : 78;
      look(a.x, a.z, baseRange, 0.15, 0.74);
    }
  }
  function inspect(site) {
    start(1000);
    look(site.x, site.z, Math.max(12, site.scale * 22), yaw, 0.72);
  }
  function updateCamera(w, h, now) {
    camera.aspect = w / h;
    camera.fov = land.spec.fov;
    camera.updateProjectionMatrix();
    aim.copy(focus);
    const dx = Math.sin(yaw) * Math.cos(pitch) * range,
      dz = Math.cos(yaw) * Math.cos(pitch) * range;
    let lift = Math.sin(pitch) * range;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10,
        ground = land.height(aim.x + t * dx, aim.z + t * dz);
      if (ground !== null) lift = Math.max(lift, (ground - aim.y + 0.35) / t);
    }
    camera.position.set(aim.x + dx, aim.y + lift, aim.z + dz);
    camera.lookAt(aim);
    ease(now);
    camera.updateMatrixWorld();
    first = false;
    return (2 * range * Math.tan((camera.fov * Math.PI) / 360)) / h;
  }
  function ease(now) {
    if (!flight) return;
    const u = clamp((now - flight.start) / flight.duration, 0, 1),
      k = u * u * (3 - 2 * u);
    const dist = flight.pos.distanceTo(camera.position);
    camera.position.lerp(flight.pos, 1 - k);
    camera.position.y += Math.sin(Math.PI * k) * dist * 0.18;
    camera.quaternion.slerp(flight.quat, 1 - k);
    if (u >= 1 || !settings.motion) flight = null;
  }
  async function mount(s, map, battle, res, context, aspect) {
    const id = s.frontier
      ? [s.frontier.seed, s.frontier.x, s.frontier.z, s.frontier.serial].join(
          "/",
        )
      : "story";
    const changed = id !== token || chapter !== map.id;
    if (id !== token) {
      table.removeFromParent();
      lines.removeFromParent();
      if (land) {
        land.sun.shadow.dispose();
        clear(land.scene);
      }
      land = s.frontier
        ? await frontierGround(engine.n.campaign, map, res.rig, surface)
        : await (
            await import("./valley-ground.mjs")
          ).storyGround(engine, docs, renderer);
      token = id;
      light.copy(land.sun.position).normalize().multiplyScalar(76);
      land.scene.add(table, lines);
      first = true;
    }
    const leaving = !!field && !battle;
    land.chapter = chapter = map.id;
    region = land.regions[s.frontier ? 0 : chapter];
    const projected = {
      ...map,
      sites: map.sites.map((a, i) => ({
        ...a,
        x: region.sites[i].x,
        z: region.sites[i].z,
      })),
    };
    const g = res.ground;
    field = battle ? region.sites[s.target] : null;
    mode = field ? "battle" : "overlook";
    clear(lines);
    table.visible = true;
    table.position.set(0, 0, 0);
    table.scale.setScalar(1);
    table.rotation.y = 0;
    land.highlight?.(null);
    let scenery, traffic;
    if (field) {
      table.position.set(field.x, field.base, field.z);
      table.rotation.y = rotation(field);
      table.scale.setScalar(field.scale);
      g.surfaceAt = (a, b) =>
        (land.height(...toWorld(field, a, b)) - field.base) / field.scale;
      scenery = res.placements
        .filter((p) => Math.hypot(p.x, p.z) < 11.8)
        .map((p) => ({ ...p, y: g.surfaceAt(p.x, p.z) }));
      grid(lines, field, land.height);
      start(950);
      reset(aspect);
    } else {
      g.surfaceAt = land.height;
      g.chart.routes = region.routes;
      scenery = structures(region, land);
      for (const site of region.sites) {
        const owned = s.held.includes(site.i);
        for (let j = -1; j <= 1; j++) {
          const [x, z] = toWorld(site, j * 0.52, owned ? 1.5 : -1.5);
          const type = owned
            ? s.roster[(j + 1) % s.roster.length]?.type
            : "medium";
          if (type)
            scenery.push({
              model: (owned ? "attacker" : "defender") + type,
              x,
              z,
              y: land.height(x, z),
              scale: 0.36 * site.scale,
              yaw: rotation(site) + (owned ? Math.PI : 0),
              tier: 0,
            });
        }
      }
      traffic = provinceTraffic(s, projected, scenery, g, context);
      if (changed) reset(aspect);
      else if (leaving) {
        start(1150);
        const site =
          region.sites[s.report?.target ?? s.target] ?? region.sites[1];
        look(site.x, site.z, Math.max(25, 39 * site.scale), 0.08, 0.79);
      }
    }
    selected = s.target;
    land.sun.shadow.needsUpdate = true;
    return { map: projected, scenery, traffic };
  }
  function draw(now, low, point = aim) {
    land.update(camera, point, settings.motion ? now : 0, low);
    if (
      land.sun.shadow.needsUpdate ||
      now - lastShadow > (low ? 380 : 150) ||
      !settings.motion
    ) {
      land.sun.target.position.copy(point);
      land.sun.position.copy(point).add(light);
      land.sun.shadow.needsUpdate = true;
      lastShadow = now;
    }
    renderer.render(land.scene, camera);
    last = now;
  }
  return {
    camera,
    table,
    mount,
    draw,
    reset,
    updateCamera,
    get moving() {
      return !!flight;
    },
    get region() {
      return region;
    },
    get field() {
      return field;
    },
    get zoom() {
      return baseRange / range;
    },
    get pitch() {
      return pitch;
    },
    get yaw() {
      return yaw;
    },
    get scene() {
      return land.scene;
    },
    get active() {
      return !!land;
    },
    position(x, y, z) {
      at.set(x, y, z).applyMatrix4(table.matrixWorld).project(camera);
      return at;
    },
    pickRegion(px, py, visit = false) {
      if (field || !land?.atlas) return;
      ray.setFromCamera({ x: px * 2 - 1, y: 1 - py * 2 }, camera);
      const hit = ray.intersectObjects(
        land.atlas.regionSelection.userData.regionPickSurfaces,
        false,
      )[0];
      const p = hit?.point;
      if (!p) return;
      const found = nearest(region.sites, p);
      if (Math.hypot(p.x - found.x, p.z - found.z) < found.r + 2)
        return found.i;
      if (visit) {
        start(1100);
        look(p.x, p.z, 20, yaw, 0.68);
      }
      return hit.object.userData.regionId;
    },
    hover(i) {
      if (!land || field) return;
      if (typeof i === "string") return land.highlight?.(i);
      const p = region.sites[i];
      land.highlight?.(p ? land.originalPlace?.(p.x, p.z) : null);
    },
    select(i, force = false, keepView = false) {
      if (field || !region.sites[i] || (!force && selected === i)) return;
      selected = i;
      if (!keepView) inspect(region.sites[i]);
    },
    focus(x, z, mag) {
      start(590);
      const [a, b] = field ? toWorld(field, x, z) : [x, z];
      look(a, b, baseRange / mag, yaw, field ? 1.07 : 0.7);
    },
    pan(dx, dz) {
      flight = null;
      look(
        focus.x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
        focus.z - dx * Math.sin(yaw) + dz * Math.cos(yaw),
        range,
      );
    },
    orbit(dx, dy) {
      flight = null;
      yaw += dx;
      pitch = clamp(pitch + dy, 0.19, 1.54);
    },
    zoomBy(factor, aspect) {
      flight = null;
      if (factor) look(focus.x, focus.z, range / factor);
      else {
        start(600);
        reset(aspect);
      }
    },
    follow(x, z, t) {
      if (mode !== "march") {
        home = { focus: focus.clone(), range, yaw, pitch };
        mode = "march";
        flight = null;
      }
      const f = Math.min(1, t * 5),
        a = home.focus;
      look(
        a.x + (x - a.x) * f,
        a.z + (z - a.z) * f,
        home.range * (1 - f) + 9 * f,
        home.yaw,
        0.58,
      );
    },
    ride() {
      start(760);
      land.riding = true;
      mode = "ride";
      table.visible = false;
      return {
        land,
        region,
        camera,
        draw(now, point) {
          ease(now);
          draw(now, !settings.detail, point);
          return !!flight;
        },
      };
    },
    returnFromRide() {
      table.visible = true;
      land.riding = false;
      mode = "overlook";
      start(850);
      land.sun.shadow.needsUpdate = true;
    },
    stats: () =>
      land
        ? {
            ...land.stats,
            mode,
            chapter,
            target: selected,
            field: field?.land.key,
            site: [region.sites[selected]?.x, region.sites[selected]?.z],
            camera: camera.position.toArray(),
            yaw,
            pitch,
            range,
            frame: last,
          }
        : null,
  };
}
