// The low-graphics board reads the same feature survey as the 3D adapter.
// This layer is decorative. Buttons retain focus, touch and all game input.
import { survey } from "./survey.mjs";
import { route } from "./war.mjs";

const fmt = (n) => Number(n.toFixed(3));
const line = (p) =>
  p.map(([x, z], i) => (i ? "L" : "M") + fmt(x) + " " + fmt(z)).join(" ");
const hex =
  line(
    Array.from({ length: 6 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 3;
      return [Math.cos(a) * 0.989, Math.sin(a) * 0.989];
    }),
  ) + "Z";
function hills(seed, battle) {
  let shapes = "";
  for (let j = 0; j < 80; j++) {
    const a = j * 2.39996,
      dist = 8.37 + Math.sin(seed + j * 57) * 0.89;
    const x = Math.sin(a) * dist,
      z = Math.cos(a) * dist * (battle ? 1 : 0.69);
    if (battle && Math.abs(z) < 1.31) continue;
    const size = fmt(0.41 + 0.2 * Math.cos(j * 29.7));
    shapes +=
      '<g transform="translate(' +
      fmt(x) +
      " " +
      fmt(z) +
      ") scale(" +
      size +
      ')"><path d="M-1 .45 -.3 -.43 .04 -.12 .43 -.84 1 .45Z" fill="#796332" fill-opacity=".26" stroke="#745535" stroke-width=".054"/><path d="M.04 -.12 .43 -.84 .45 -.19 .28 -.28 .24 -.08Z" fill="#fff1c1"/></g>';
  }
  return '<g opacity=".63">' + shapes + "</g>";
}
function castle(x, z, own, star) {
  const ink = own ? "#9f3320" : "#243f47";
  return (
    '<g transform="translate(' +
    fmt(x) +
    " " +
    fmt(z) +
    ") scale(" +
    (star ? 1.33 : 1) +
    ')" fill="#f5deb1" stroke="#69492d" stroke-width=".036"><path d="M-.36 -.17V-.63H-.22V-.46H.22V-.63H.36V-.17Z"/><path d="M-.07 -.17V-.3a.07 .07 0 0 1 .14 0V-.17ZM-.28 -.64V-1.08l.56 .06-.09 .08.09 .11-.56 -.04Z" fill="' +
    ink +
    '"/></g>'
  );
}
function detail(type) {
  switch (type) {
    case "rock":
      return '<path d="M-.59 .29-.37-.17-.08-.48.38-.28.57 .3Z" fill="#84715a"/><path d="M-.49 .39 .48-.48M-.5-.48 .49 .39" stroke="#644738" stroke-width=".085"/>';
    case "wood":
      return '<path d="M-.56-.32-.35-.76-.12-.32ZM-.22-.18.04-.71.27-.18ZM.2-.29.4-.66.58-.29Z" fill="#395944"/>';
    case "farm":
      return '<path d="M-.45-.49H.47M-.46-.32H.49M-.41-.15H.47" stroke="#a56529" stroke-width=".089"/>';
    case "bridge":
      return '<path d="M-.48-.85H.48V.85H-.48Z" fill="#d1a069" stroke="#704931" stroke-width=".08"/><path d="M-.48-.69H.48M-.48-.46H.48M-.48.46H.48M-.48.69H.48" stroke="#936744" stroke-width=".075"/>';
    default:
      return "";
  }
}
const colours = {
  wood: "#60844c",
  farm: "#ecb556",
  rock: "#89796c",
  road: "#f8dc9d",
  river: "#4a8380",
  bridge: "#76acac",
};
function tactical(chart) {
  const water = chart.channel.length
    ? '<path d="' +
      line(chart.channel) +
      '" fill="none" stroke="#427c83" stroke-width="1.5" opacity=".77"/>'
    : "";
  const cells = chart.cells
    .map(
      ({ xy: [x, z], type }) =>
        '<g transform="translate(' +
        fmt(x) +
        " " +
        fmt(z) +
        ')"><path d="' +
        hex +
        '" stroke="#765732" stroke-width=".033" fill="' +
        (colours[type] || "#f9e4ad") +
        '" fill-opacity="' +
        (colours[type] ? ".49" : ".23") +
        '"/>' +
        detail(type) +
        "</g>",
    )
    .join("");
  return water + cells;
}
export const placeZ = (p, map) =>
  p.z + (p.i === 5 || p.i === 9 ? 0.6 : 0) * (map.id % 2 ? -1 : 1);
function strategic(map, s) {
  const sites = map.sites.map((p) => ({ ...p, z: placeZ(p, map) }));
  let d = "";
  for (const [a, b] of map.edges) {
    const u = sites[a],
      v = sites[b];
    const connected = s.held.includes(a) || s.held.includes(b);
    const selected = connected && (a === s.target || b === s.target);
    const path = line([
      [u.x, u.z],
      [v.x, v.z],
    ]);
    d +=
      '<path d="' +
      path +
      '" stroke="' +
      (connected ? "#73422f" : "#936f44") +
      '" stroke-width=".15" opacity=".75"/><path d="' +
      path +
      '" stroke="' +
      (selected ? "#ffe599" : "#ead6aa") +
      '" stroke-width=".086" ' +
      (connected ? "" : 'stroke-dasharray=".14 .09"') +
      "/>";
  }
  return (
    d +
    sites
      .map((p) => castle(p.x, p.z, route(s, p.i) === "Roman", p.i % 10 === 0))
      .join("")
  );
}
export function parchment(holder) {
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.classList.add("parchment");
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("viewBox", "0 0 1000 1000");
  layer.setAttribute("preserveAspectRatio", "none");
  holder.prepend(layer);
  let tag = "",
    trail;
  return {
    draw(map, battle, s) {
      const id = [
        map.id,
        !!battle,
        s.target,
        s.held.join("."),
        battle?.features.map((f) => [f.type, f.q, f.r].join("/")).join("|"),
      ].join("-");
      if (tag === id) return;
      tag = id;
      const { chart } = survey({
        request: {
          map,
          battle: battle
            ? { features: battle.features, target: s.target }
            : null,
        },
      });
      layer.innerHTML =
        '<g transform="translate(500 500) scale(55 ' +
        (battle ? 56.5 : 72.5) +
        ')">' +
        hills(chart.seed, !!battle) +
        (battle ? tactical(chart) : strategic(map, s)) +
        '<path id="map-trail" fill="none" stroke-dasharray=".12 .19" stroke-linecap="round" stroke-width=".123"/></g>';
      trail = layer.querySelector("#map-trail");
    },
    preview(points, hostile) {
      trail?.setAttribute("stroke", hostile ? "#ad281c" : "#155654");
      trail?.setAttribute("d", line(points));
    },
  };
}
