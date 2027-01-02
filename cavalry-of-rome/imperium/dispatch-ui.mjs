import { route, benefits, guardedRoad, names } from "./war.mjs";
import {
  approaches,
  intelligence,
  isScouted,
  officerOf,
  qualified,
  projects,
  titleOf,
  workAt,
  reserveAvailable,
} from "./eagles.mjs";
import { esc } from "./interface.mjs";

export function bearingsUI(node, s, map, order, u) {
  if (
    !order ||
    !["map", "battle"].includes(s.phase) ||
    s.frontier?.outcome ||
    s.frontier?.retired
  ) {
    node.replaceChildren();
    return;
  }
  const b = s.session?.battle.battle;
  if (b) {
    node.innerHTML =
      (s.session.writ
        ? '<span class="pledged">' +
          esc(order.text) +
          (b.turn % 2 === 0 ? "<br>" + esc(order.response) : "") +
          "</span>"
        : "") +
      (u && reserveAvailable(s, u.id)
        ? '<button data-ui="relief">Reinforce · 1 CP / 1 supply</button>'
        : "");
    return;
  }
  const roads = map.sites
    .filter((p) => route(s, p.i) === "Open")
    .sort((a, b) => Number(b.i === s.target) - Number(a.i === s.target));
  const threat = guardedRoad(s);
  const html = roads.map((p) => {
    const label = (isScouted(s, p.i) ? "✓ " : "") + esc(p.name);
    return (
      '<button data-ui="road-' +
      p.i +
      '" aria-pressed="' +
      (s.target === p.i) +
      '" aria-label="' +
      esc(p.name) +
      " · " +
      esc(benefits[p.kind]) +
      ' · Review approach"><b>' +
      label +
      "</b><small>" +
      (threat === p.i ? "Reinforced" : esc(benefits[p.kind])) +
      "</small></button>"
    );
  });
  if (!html.length) {
    node.replaceChildren();
    return;
  }
  node.innerHTML =
    '<span class="path-caption">' +
    (s.day === 1 ? "Choose a road" : "Open roads") +
    "</span>" +
    html.slice(0, 2).join("") +
    (roads.length > 2
      ? '<button data-ui="allroads" aria-label="All open roads">+' +
        (roads.length - 2) +
        "</button>"
      : "");
}

export function missionPanel(s, map, order, land, btn, block, canRide) {
  if (!order || s.phase !== "map") return "";
  const i = s.target,
    open = route(s, i) === "Open",
    pledge = s.staff?.pledge === i;
  if (!open) return s.held.includes(i) ? workPanel(s, map, i, btn, block) : "";
  const scouted = isScouted(s),
    g = intelligence(s, map, land);
  const lane = s.staff?.focus === i ? s.staff.approach : 0;
  const report = scouted
    ? "<p>" +
      g.foes +
      " defenders · " +
      (g.reserve ? "reserve sighted" : "no reserve") +
      ' · Cavalry deployment</p><div class="eagle-choices">' +
      approaches
        .map((v, j) => btn("wing-" + j, v, lane === j ? "on" : ""))
        .join("") +
      "</div>"
    : canRide
      ? "<p>Ride within 390 m and choose Scout to reveal the garrison and position your cavalry.</p>"
      : "";
  return block(
    esc(order.landmark) + " · " + esc(order.terrain),
    "<p>" +
      esc(
        s.frontier
          ? "The frontier garrison holds " +
              order.name +
              ". Check the supply line before you ride."
          : order.brief,
      ) +
      "</p>" +
      report +
      "<p>Distinction · " +
      esc(order.text) +
      " for +18 renown on victory. Accepting lets the enemy " +
      esc(order.response.toLowerCase()) +
      ' on even rounds.</p><div class="eagle-orders">' +
      btn(
        "writ",
        pledge ? "Cancel distinction" : "Accept distinction",
        pledge ? "on" : "",
      ) +
      (scouted
        ? btn(
            "commitwing",
            "March on " +
              esc(map.names[i]) +
              " · " +
              (i === 10 && s.siege ? s.siege.plan : "1 day / 1 supply"),
            "primary",
            !s.supply || !s.roster.length,
          )
        : "") +
      "</div>",
  );
}
const aid = [
  "",
  "Grow 1 extra grain per dawn.",
  "Reduce unrest by 5 and guard the road at dawn.",
  "Return 1 injured soldier to duty per dawn.",
];
export function workPanel(s, map, i, btn, block) {
  const v = workAt(s, i),
    broken = !!s.realm?.sites[i]?.damage;
  const status = broken
    ? "<p>The road needs repairs before work can continue.</p>"
    : "";
  return block(
    esc(map.names[i]) + " · " + (v ? projects[v] : "Public works"),
    status +
      (v
        ? "<p>" + aid[v] + "</p>"
        : "<p>Build once for 24 denarii and gain 6 trust. Benefits last through this theater while the road is intact.</p>" +
          projects
            .slice(1)
            .map((name, j) =>
              btn(
                "works-" + i + "-" + (j + 1),
                name + "<small>" + aid[j + 1] + "</small>",
                "",
                broken || s.gold < 24,
              ),
            )
            .join("")),
  );
}
export function staffPanel(s, map, btn, block, officer, capacity) {
  const count = s.staff?.captives ?? 0,
    boss = officerOf(s);
  const available = s.roster.filter((u) => qualified(s, u));
  const skill = {
    heavy: "+1 opening Momentum",
    medium: "+5 morale to the line",
    light: "+1 battle supply",
  };
  return (
    (count
      ? block(
          "Prisoners · " + count,
          btn("terms-release", "Release · +6 morale", "", s.morale >= 100) +
            btn(
              "terms-exchange",
              "Exchange · return 1 soldier",
              "",
              !s.roster.some((u) => u.hp < capacity(u)),
            ),
        )
      : "") +
    block(
      "Command appointment",
      available.length
        ? "<p>Your legate gains 12 morale at deployment. Choose one standard.</p>" +
            available
              .map((u) =>
                btn(
                  "legate-" + s.roster.indexOf(u),
                  (u === boss ? "Relieve " : "Appoint ") +
                    esc(officer(u)) +
                    "<small>" +
                    titleOf(s, u) +
                    " · " +
                    names[u.type] +
                    " · " +
                    skill[u.type] +
                    "</small>",
                  u === boss ? "on" : "",
                ),
              )
              .join("")
        : "<p>Win three battles with a formation to appoint its officer. At eight wins the officer earns senior rank.</p>",
    ) +
    '<h3>Construction</h3><div class="eagle-choices">' +
    s.held
      .map((i) =>
        btn(
          "manage-" + i,
          esc(map.names[i]) +
            "<small>" +
            (projects[workAt(s, i)] || "Build") +
            "</small>",
        ),
      )
      .join("") +
    "</div>"
  );
}

export function results(s, map, block) {
  const r = s.report;
  if (!r) return "";
  const lines = [];
  if (r.citation) lines.push("Field distinction won · +18 renown.");
  if (r.captives)
    lines.push(r.captives + " captured. Visit Camp to offer terms.");
  if (r.win) {
    const roads = map.sites.filter(
      (p) => route(s, p.i) === "Open" && p.links.includes(r.target),
    );
    if (roads.length)
      lines.push(
        "Roads from " +
          esc(map.names[r.target]) +
          " · " +
          roads.map((p) => esc(p.name)).join(", ") +
          ".",
      );
    const promotion = s.roster.filter((u) => [3, 8].includes(u.wins));
    if (promotion.length)
      lines.push(
        "New rank · " +
          promotion.map((u) => names[u.type] + " " + titleOf(s, u)).join(", ") +
          ".",
      );
  }
  return lines.length
    ? block("Dispatches", lines.map((msg) => "<p>" + msg + "</p>").join(""))
    : "";
}
