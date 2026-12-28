import * as T from "../vendor/graphics.mjs";
import { instanceGeometry } from "../vendor/runtime.mjs";
import { groundContact } from "./atelier.mjs";
import { identity } from "./battalions.mjs";
import { inkHull } from "./ink.mjs";
import { esc, emblem } from "./interface.mjs";
import {
  provinceState,
  provinceOrders,
  provincePolicy,
  settlementActivity,
} from "./settlement.mjs";

const entries = {
  occupied: "The road was damaged in the fighting.",
  repulsed: "The assault left a broken road.",
  patrol: "Mounted guards protect the route.",
  repair: "Road crews will finish by dawn.",
  repaired: "The road reopened.",
  relief: "Grain distributed to households.",
  purchase: "The baggage train collected provisions.",
  pact: "The elders granted safe passage.",
  raided: "Raiders struck the road.",
  broken: "Rome broke the truce.",
  expired: "The trading agreement expired.",
  delayed: "A loaded cart is waiting for the road.",
  diverted: "A shipment changed course.",
  returned: "A cart returned with its cargo.",
  delivered: "A convoy reached town.",
  intercepted: "A caravan was seized at the border.",
};
const sites = [
  "Granary farms",
  "Smithies",
  "Temple gardens",
  "Garrison",
  "Signal tower",
  "Market stalls",
];
const locked = (s) => s.phase !== "map" || s.frontier?.outcome || s.frontier?.retired;
const source = (s, map) => {
  const v = map.sites[s.target];
  return v && (s.held.includes(v.i) || v.links.some((i) => s.held.includes(i)))
    ? v.i
    : s.held.at(-1);
};
const button = (id, content, disabled = false) =>
  `<button type="button" data-ui="province-${id}"${disabled ? " disabled" : ""}>${content}</button>`;

export function provinceButton(s, map) {
  if (locked(s)) return "";
  const i = source(s, map);
  const r = provinceState(s, map);
  const alerts = r.sites.filter((t) => t.roman && t.damage && !t.repairDue).length;
  const label = r.decree
    ? "Orders issued"
    : alerts
      ? alerts + (alerts === 1 ? " damaged road" : " damaged roads")
      : "Trade and patrols";
  return `<button class="town-link" data-ui="province-${i}">${emblem("route")}<span>Provinces</span><small>${label}</small></button>`;
}
export function provinceReport(s, map) {
  const t = s.realm?.sites[s.report?.target];
  if (!t) return "";
  const outgoing = s.realm.convoys.find((c) => c.from === t.i);
  const summary = s.report.win
    ? `${t.trust}% trust. ${outgoing ? "A cart is bound for " + esc(map.sites[outgoing.to].name) + "." : "The town is low on grain."} Send a patrol or repairs from camp.`
    : "The road is damaged. A truce can reopen trade.";
  return `<p class="town-report">${emblem("banner")}<span>${summary}</span></p>`;
}
function road(t, day) {
  if (t.repairDue) return "Repairs due at dawn";
  if (t.patrolUntil >= day) return "Guarded through day " + t.patrolUntil;
  if (t.truceUntil >= day) return "Safe passage through day " + t.truceUntil;
  if (t.damage) return "Broken road · carts delayed";
  if (t.scar) return "Road restored";
  return "Road open";
}
function orders(s, map, t, r) {
  if (r.decree)
    return `<p role="status">${entries[r.decree]} Issue your next order after a march or rest.</p>`;
  const offers = provinceOrders(s, map, t.i, r);
  if (!offers.length)
    return `<p>${
      t.truceUntil >= r.day
        ? "Attacking during safe passage costs 5 morale."
        : "Hold an adjacent town before offering safe passage."
    }</p>`;
  return `<div class="town-actions">${offers
    .map((o) => {
      const price = o.gold ? o.gold + " denarii" : o.supply ? o.supply + " supply" : "";
      const why = o.allowed
        ? o.detail
        : o.gold > s.gold
          ? "Short of denarii"
          : o.supply > s.supply
            ? "Short of supplies"
            : o.order === "relief"
              ? "Granary full"
              : o.order === "purchase"
                ? s.supply === 20
                  ? "Army stores full"
                  : t.damage >= 2 && t.patrolUntil < r.day
                    ? "Repair or guard the road first"
                    : "No surplus to sell"
                : "Recruit cavalry first";
      return button(
        t.i + "-" + o.order + "-" + s.day,
        `<strong>${o.name}</strong><b>${price}</b><small>${why}</small>`,
        !o.allowed,
      );
    })
    .join("")}</div>`;
}
export function provinceView(s, map, i = source(s, map)) {
  const r = provinceState(s, map),
    t = r.sites[i],
    v = map.sites[i],
    b = t.book;
  const activity = settlementActivity(s, map);
  const nav = (step, label) => button((i + step + r.sites.length) % r.sites.length, label);
  const title = v.kind === 5 && map.biome === "coast" ? "Harbor market" : sites[v.kind];
  const signals = [t.roman ? "Roman" : esc(map.leader), title, road(t, r.day)];
  const news = r.log.filter((e) => e.i === i).slice(0, 4);
  const shipments = activity.convoys.filter((c) => c.from === i || c.to === i);
  const report = news.map((e) => `<li>Day ${e.day} · ${entries[e.event]}</li>`).join("");
  const carts = shipments
    .map(
      (c) => `<li>${esc(map.sites[c.from].name)} → ${esc(map.sites[c.to].name)}
    · ${c.amount} grain ${c.guarded ? "· guarded" : c.depart < r.day ? "· delayed" : ""}</li>`,
    )
    .join("");
  const policy = provincePolicy(s);
  const motive = s.frontier
    ? map.leader +
      " seeks " +
      sites[policy.need].toLowerCase() +
      ". These towns need more food."
    : policy.motive;
  const dangers =
    t.stock < Math.ceil(t.households / 12) + Number(v.kind === policy.need)
      ? " Food is scarce."
      : "";
  return `<div class="town">
    <div class="town-nav">${nav(-1, "‹ Previous")}<strong>${esc(v.name)}</strong>${nav(1, "Next ›")}</div>
    <p class="town-road">${signals.join(" · ")}</p>
    <div class="town-stats"><div>Grain<b>${t.stock}</b></div><div>Trust<b>${t.trust}%</b></div>
      <div>Unrest<b>${t.unrest}%</b></div><div>Workers<b>${t.labor}</b></div></div>
    <p>${esc(motive)}${dangers}</p>
    ${carts ? '<ul class="town-carts">' + carts + "</ul>" : ""}
    <div class="town-army">Day ${r.day} · ${s.gold} denarii · ${s.supply} supply · One order a day</div>
    ${orders(s, map, t, r)}
    <details><summary>Grain ledger and dispatches</summary>
    <p>${t.households} households · ${b.open} grain at dawn<br>
    +${b.crop} harvested · +${b.arrivals} delivered · +${b.relief} relief<br>
    −${b.use} consumed · −${b.sent} sent · −${b.loss} lost · −${b.requisition} sold</p>
    ${report ? "<ul>" + report + "</ul>" : ""}
    ${t.scar ? "<p>Lasting mark · " + { raid: "Raided fields", battle: "Battle scars", broken: "Broken oath" }[t.scar] + "</p>" : ""}
    ${r.history.length ? "<h3>Earlier campaigns</h3>" + r.history.map((h) => `<p>Chapter ${h.chapter + 1} · ${h.held} governed · ${h.trust}% trust · ${h.scars} scarred towns · ${h.treaties} truces</p>`).join("") : ""}
    </details>
  </div>`;
}
export function provinceAction(id, s, map, modal, act) {
  if (!id?.startsWith("province-")) return false;
  if (locked(s)) return true;
  const [, site, order, day] = id.split("-"),
    i = Number(site);
  if (!Number.isInteger(i) || !map.sites[i]) return true;
  if (order) act({ type: "province", i, order, day: Number(day) });
  else modal("Provinces", provinceView(s, map, i), true, "provinces");
  return true;
}

// Bake a handcart once per cargo size. All carts on the same road network
// share the game's layered paint, welded ink hulls and instance buffers.
function cartGeometry(load) {
  const xyz = [],
    normal = [],
    color = [],
    uv = [],
    response = [],
    width = [],
    indices = [];
  function add(geo, tint, x, y, z, metal = false) {
    geo.translate(x, y, z);
    const start = xyz.length / 3,
      c = new T.Color(tint);
    const a = geo.attributes;
    for (let i = 0; i < a.position.count; i++) {
      xyz.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      normal.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      uv.push(a.uv.getX(i), a.uv.getY(i));
      color.push(c.r, c.g, c.b);
      response.push(metal ? 0.4 : 0.82, metal ? 0.72 : 0, 0.21);
      width.push(metal ? 0.28 : 0.48);
    }
    for (const i of geo.index.array) indices.push(start + i);
    geo.dispose();
  }
  const box = (tint, x, y, z, w, h, d) => add(new T.BoxGeometry(w, h, d), tint, x, y, z);
  if (!load) {
    // One wheel, axle along X. The spoke ends meet the iron tire.
    add(new T.TorusGeometry(0.058, 0.009, 5, 16).rotateY(Math.PI / 2), 0x4b4040, 0, 0, 0, true);
    for (let i = 0; i < 4; i++)
      add(new T.BoxGeometry(0.012, 0.012, 0.108).rotateX((i * Math.PI) / 4), 0x92512d, 0, 0, 0);
    add(
      new T.CylinderGeometry(0.016, 0.016, 0.036, 8).rotateZ(Math.PI / 2),
      0xcc963c,
      0,
      0,
      0,
      true,
    );
  } else {
    const trim = [0, 0x954126, 0x49604a, 0x79302d][load];
    box(0x613723, 0, 0, 0, 0.227, 0.016, 0.019);
    box(0x8c5430, 0, 0.021, 0, 0.158, 0.026, 0.228);
    for (const sign of [-1, 1]) {
      box(0x784323, sign * 0.063, 0.044, 0.167, 0.013, 0.016, 0.338);
      box(trim, sign * 0.078, 0.066, 0, 0.014, 0.065, 0.23);
      for (const end of [-1, 1])
        box(0xc09054, sign * 0.078, 0.065, end * 0.103, 0.019, 0.092, 0.015);
      box(0xae6f36, 0, 0.056, sign * 0.109, 0.146, 0.049, 0.016);
    }
    for (let i = 0; i < load; i++) {
      const z = (i - (load - 1) / 2) * 0.064;
      add(new T.SphereGeometry(1, 9, 6).scale(0.074, 0.052, 0.044), 0xecc273, 0, 0.082, z);
      box(0x885636, 0, 0.132, z, 0.013, 0.008, 0.039);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [name, stream, size] of [
    ["position", xyz, 3],
    ["normal", normal, 3],
    ["uv", uv, 2],
    ["response", response, 3],
    ["inkWidth", width, 1],
    ["color", color, 3],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(stream, size));
  geo.setIndex(indices);
  return geo;
}

function cartPool(load, count, ctx) {
  const data = instanceGeometry(
    "rome.cart." + load,
    Array.from({ length: count }, () => new T.Matrix4().elements).flat(),
  );
  const paint = ctx.surface(ctx.rig.materials.paint, { props: true, vertexColors: true });
  const mesh = new T.InstancedMesh(cartGeometry(load), paint, data.count);
  mesh.name = data.meshId;
  mesh.instanceMatrix.array.set(data.transforms);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  ctx.ground.add(mesh, inkHull(mesh, ctx.pen));
  return mesh;
}
function segment(chart, map, from, to) {
  const i = map.edges.findIndex(
    ([a, b]) => (a === from && b === to) || (a === to && b === from),
  );
  if (i < 0) return [];
  const points = chart.routes[i];
  const a = map.sites[from],
    b = map.sites[to];
  // Avoid crossing town walls. Reverse only a private copy of the road.
  const path = points.filter(
    ([x, z]) =>
      Math.hypot(a.x - x, a.z - z) > (a.i % 10 ? 0.87 : 1.17) &&
      Math.hypot(b.x - x, b.z - z) > (b.i % 10 ? 0.87 : 1.17),
  );
  return map.edges[i][0] === from ? path : path.reverse();
}

// Returns a visual update only. A cart can cross the view repeatedly without
// changing its grain balance. Delivery happens on the next campaign dawn.
export function provinceTraffic(s, map, scenery, g, ctx) {
  if (!s.realm || g.battle) return;
  const { sites, convoys } = settlementActivity(s, map);
  const smoke = [],
    wagons = [],
    lanes = new Set(),
    active = new Set();
  const floor = (x, z) => groundContact(g, x, z);
  for (const c of convoys) {
    const from = map.sites[c.from],
      to = map.sites[c.to];
    if (!s.realm.sites[c.from].roman && !s.realm.sites[c.to].roman) continue;
    const lane = Math.min(c.from, c.to) * 11 + Math.max(c.from, c.to);
    if (lanes.has(lane)) continue;
    const path = segment(g.chart, map, c.from, c.to);
    if (path.length < 3) continue;
    lanes.add(lane);
    // Replace the ambient soldier already walking along this same road.
    for (let i = scenery.length - 1; i >= 0; i--) {
      const old = scenery[i].route;
      if (
        old &&
        path.some(([x, z]) => x === old[old.length >> 1][0] && z === old[old.length >> 1][2])
      )
        scenery.splice(i, 1);
    }
    const route = path.map(([x, z]) => [x, floor(x, z), z]);
    const [x, y, z] = route[route.length >> 1];
    const a = {
      model: c.guarded ? "attackerheavy" : "attackerlight",
      key: "cargo-" + lane,
      scale: c.guarded ? 0.168 : 0.184,
      yaw: Math.atan2(to.x - from.x, to.z - from.z),
      x,
      y,
      z,
      tier: 0,
      route,
    };
    const stalled = c.depart < s.day && !c.guarded;
    if (stalled) delete a.route;
    scenery.push(a);
    active.add(c.from);
    active.add(c.to);
    const length = route
      .slice(1)
      .reduce((d, p, j) => d + Math.hypot(p[0] - route[j][0], p[2] - route[j][2]), 0);
    wagons.push({
      route,
      a,
      stalled,
      length,
      phase: identity(a, map.id).phase,
      load: c.amount,
    });
  }
  for (const t of sites) {
    if (!s.realm.sites[t.i].roman && !t.truce) continue;
    const v = map.sites[t.i],
      dest = v.links[0];
    const branch = segment(g.chart, map, t.i, dest);
    if (!branch.length) continue;
    const [x, z] = branch[0],
      angle = Math.atan2(x - v.x, z - v.z);
    const dx = Math.cos(angle),
      dz = -Math.sin(angle);
    function post(model, at, size, yaw) {
      const u = x + at * dx,
        w = z + at * dz;
      scenery.push({ model, x: u, y: floor(u, w), z: w, scale: size, yaw, tier: 0 });
    }
    if (t.damage) {
      post("rock", -0.21, 0.19, angle);
      if (t.damage > 1) post("rock", -0.34, 0.13, angle + 0.7);
      smoke.push([x - 0.21 * dx, floor(x - 0.21 * dx, z - 0.21 * dz) + 0.06, z - 0.21 * dz]);
    } else if (t.scar) post("rock", -0.24, 0.078, angle);
    if (t.truce) {
      post("attackerlight", 0.18, 0.18, angle - Math.PI / 2);
      post("defenderlight", -0.18, 0.18, angle + Math.PI / 2);
    } else if (t.patrol && !active.has(t.i)) post("attackerheavy", 0.2, 0.18, angle);
  }
  const bodies = new Map(),
    wheels = wagons.length && cartPool(0, wagons.length * 2, ctx);
  for (const w of wagons) {
    if (!bodies.has(w.load))
      bodies.set(
        w.load,
        cartPool(w.load, wagons.filter((other) => other.load === w.load).length, ctx),
      );
    w.index = wagons
      .slice(0, wagons.indexOf(w))
      .filter((other) => other.load === w.load).length;
  }
  const pose = new T.Object3D();
  let plume = 0;
  function update(now, low) {
    let n = 0;
    for (const { route, a, stalled, length, phase, load, index } of wagons) {
      // Match the skinned escort's distance and yaw exactly (battalions.mjs).
      const clock = 0.00038 * now + phase,
        t = 0.5 - 0.5 * Math.cos(clock);
      const k = t * (route.length - 1),
        i = Math.min(route.length - 2, Math.floor(k)),
        f = k - i;
      const [u, , v] = route[i],
        [end, , w] = route[i + 1];
      const yaw = stalled
        ? a.yaw
        : Math.atan2(end - u, w - v) + Math.PI * (0.5 - 0.5 * Math.tanh(8 * Math.sin(clock)));
      const sx = Math.sin(yaw),
        cz = Math.cos(yaw);
      const x = (stalled ? a.x : u + (end - u) * f) - sx * 0.318,
        z = (stalled ? a.z : v + (w - v) * f) - cz * 0.318;
      const h1 = floor(x - cz * 0.103, z + sx * 0.103),
        h2 = floor(x + cz * 0.103, z - sx * 0.103);
      const h = (h1 + h2) * 0.5 + 0.067;
      const pitch = Math.atan2(h - 0.067 - floor(x + sx * 0.2, z + cz * 0.2), 0.2);
      const roll = Math.atan2(h2 - h1, 0.206);
      pose.position.set(x, h, z);
      pose.rotation.set(pitch, yaw, roll, "YXZ");
      pose.updateMatrix();
      bodies.get(load).setMatrixAt(index, pose.matrix);
      const distance =
        (Math.floor(clock / (2 * Math.PI)) * 2 + (Math.sin(clock) < 0 ? 2 - t : t)) * length;
      for (const sign of [-1, 1]) {
        pose.position.set(
          x + sign * cz * 0.103,
          (sign < 0 ? h1 : h2) + 0.067,
          z - sign * sx * 0.103,
        );
        pose.rotation.set(stalled ? 0 : distance / 0.067, yaw, roll, "YZX");
        pose.updateMatrix();
        wheels.setMatrixAt(n++, pose.matrix);
      }
    }
    if (wheels) wheels.instanceMatrix.needsUpdate = true;
    for (const mesh of bodies.values()) mesh.instanceMatrix.needsUpdate = true;
    if (now > plume) {
      for (const p of smoke.slice(0, low ? 2 : 5)) ctx.particles.burst("smoke", ...p, now);
      plume = now + (low ? 1300 : 780);
    }
  }
  update(0, false);
  return update;
}
