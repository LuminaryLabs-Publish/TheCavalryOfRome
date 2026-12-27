import { capacity } from "./campaign.mjs";
import { mission, guardedRoad } from "./war.mjs";
import {
  openGame,
  kit,
  readSave,
  writeSave,
  alive,
  advise,
} from "./campaign.mjs";
import { artOps } from "./atelier.mjs";
import {
  theaters,
  names,
  route,
  traits,
  benefits,
  formations,
  stanceNotes,
  ranks,
  prices,
  point,
  key,
  hexes,
} from "./war.mjs";
import { createVista } from "./vista.mjs";
import {
  reachableHexes,
  attackableUnits,
  UNIT_STATS,
} from "../tactical/hex-combat.mjs";
import {
  DOCTRINE_DEFS,
  dispatchMultiplayerAction,
} from "../multiplayer/turn-rules.mjs";
const $ = (id) => document.getElementById(id),
  sheet = $("sheet"),
  panel = $("orders"),
  root = $("view");
const roman = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];
const settings = {
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  detail: innerWidth > 720,
  music: true,
  sound: true,
};
let storage;
try {
  storage = localStorage;
  Object.assign(settings, JSON.parse(storage.getItem("rome.options")));
} catch {}
let game,
  engine,
  scene,
  s,
  map,
  b,
  u,
  active,
  choices = {},
  locked = false,
  timer,
  music = new Audio(new URL("march.mp3", import.meta.url)),
  ctx;
music.volume = 0.28;
music.loop = true;
const note = (msg) => {
  clearTimeout(timer);
  $("notice").textContent = msg;
  timer = setTimeout(() => ($("notice").textContent = ""), 3100);
};
const btn = (id, label, cls = "", blocked = false, title = "") =>
  '<button data-ui="' +
  id +
  '" class="' +
  cls +
  '" ' +
  (blocked ? "disabled" : "") +
  " " +
  (title ? 'title="' + title + '"' : "") +
  ">" +
  label +
  "</button>";
const block = (head, content, cls = "") =>
  '<div class="block ' +
  cls +
  '"><div class="over">' +
  head +
  "</div>" +
  content +
  "</div>";
const row = (a, c) => '<div class="row">' + a + c + "</div>";
const icons = {
  Day: "M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0",
  Denarii:
    "M2 7a8 4 0 1 0 16 0A8 4 0 1 0 2 7M2 7v9c0 5 16 5 16 0V7M2 12c0 5 16 5 16 0M18 10c6 1 6 9 0 10",
  Supply:
    "M12 22V7M12 8Q7 5 12 1Q17 5 12 8M12 13Q4 13 4 6Q12 7 12 13M12 19Q4 19 4 12Q12 13 12 19M12 13Q20 13 20 6Q12 7 12 13M12 19Q20 19 20 12Q12 13 12 19",
  Morale: "M12 2L3 5v6q0 7 9 11 9-4 9-11V5zM12 3v18M6 8h12",
};
icons.Round = icons.Day;
icons.Command = icons.Morale;
icons.Momentum = "M13 1 4 14h7l-1 9 10-14h-8z";
const stat = (label, n) =>
  '<div class="stat"><svg viewBox="0 0 24 24"><path d="' +
  icons[label] +
  '"/></svg><small>' +
  label +
  "</small><span>" +
  n +
  "</span></div>";
function audio() {
  if (settings.music && music.paused) music.play().catch(() => {});
  if (!settings.music) music.pause();
  if (settings.sound && window.AudioContext) {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
  }
}
function cue(strike = false) {
  if (!ctx || !settings.sound) return;
  const t = ctx.currentTime;
  for (let f of strike ? [126, 971, 2131] : [241]) {
    const osc = ctx.createOscillator(),
      vol = ctx.createGain();
    osc.type = f === 126 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.125);
    vol.gain.setValueAtTime(f > 500 ? 0.027 : 0.109, t);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + (strike ? 0.26 : 0.085));
    osc.connect(vol).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.29);
  }
}
function eventSummary(event) {
  const label = (id) => {
    const unit = b.units.find((a) => a.id === id);
    return unit
      ? (unit.side === "attacker" ? "Roman " : "Enemy ") + unit.label
      : "Unit";
  };
  switch (event.type) {
    case "unit-moved":
      return label(event.unitId) + " moved";
    case "unit-attacked":
      return (
        (event.charge ? "Charge · " : "") +
        label(event.defenderId) +
        " −" +
        event.damage
      );
    case "counterattacked":
      return "Counter · " + label(event.defenderId) + " −" + event.damage;
    case "doctrine-played":
      return (
        (event.side === "attacker" ? "Rome" : "Enemy") +
        " · " +
        DOCTRINE_DEFS[event.cardType].title
      );
    case "formation-rallied":
      return label(event.unitId) + " rallied";
    case "momentum-surge":
      return "Momentum spent · +1 Command";
    default:
      return "";
  }
}
function status() {
  const p = s.session?.battle.players.attacker;
  $("stores").innerHTML = b
    ? stat("Round", b.turn + "/20") +
      stat("Command", p.command) +
      stat("Supply", p.supply) +
      stat("Momentum", p.momentum)
    : stat("Day", s.day + "/" + (s.difficulty === "normal" ? 18 : 13)) +
      stat("Denarii", s.gold) +
      stat("Supply", s.supply) +
      stat("Morale", s.morale + "%");
  $("heading").innerHTML =
    "<small>" +
    (b
      ? "Engagement · " + map.region
      : "Campaign " + roman[s.chapter] + " / XII · " + map.region) +
    "</small><h1>" +
    (b ? map.names[s.target] : map.title) +
    "</h1><span>" +
    (b
      ? "Bonus · " + mission(s.chapter, s.target)[0]
      : map.weather[0].toUpperCase() +
        map.weather.slice(1) +
        " · " +
        s.held.length +
        " of 11 held") +
    "</span>";
  $("key").innerHTML = b
    ? '<i class="red"></i>Rome<i></i>Enemy<i class="open"></i>Selected'
    : '<i class="red"></i>Roman<i class="open"></i>Open<i></i>Enemy';
}
function strategic() {
  const p = map.sites[s.target],
    mode = route(s, p.i),
    ready = mode === "Open",
    won = mode === "Roman",
    needed = Math.max(0, map.quota + 1 - s.held.length);
  let lead = won
    ? "This province supplies the column."
    : mode === "Guarded"
      ? "Take " + needed + " more provinces to besiege the capital."
      : mode === "Isolated"
        ? "Take a connected province to open this road."
        : "Victory grants " + benefits[p.kind].toLowerCase() + ".";
  const threat = guardedRoad(s);
  if (ready)
    lead += " " + mission(s.chapter, p.i)[0] + " for 12 extra denarii.";
  const roster = ranks
    .map((rank) =>
      btn(
        "hire-" + rank,
        "<b>" +
          s.roster.filter((r) => r.type === rank).length +
          "</b>" +
          names[rank] +
          "<br><small>+ " +
          prices[rank] +
          "</small>",
        "",
        s.roster.length >= 8 || s.gold < prices[rank],
        "Recruit " + names[rank] + " for " + prices[rank] + " denarii",
      ),
    )
    .join("");
  const strain = s.roster.reduce((v, u) => v + capacity(u) - u.hp, 0);
  const go = !s.supply
    ? "Rest to refill supply"
    : !s.roster.length
      ? "Recruit a formation"
      : ready
        ? "March on " + p.name
        : mode === "Roman"
          ? "Choose a frontier"
          : "Road closed";
  return (
    block(
      "Chapter objective",
      "<p>Take <strong>" +
        map.quota +
        " provinces</strong>, then capture <strong>" +
        map.names[10] +
        "</strong>.</p>" +
        (threat === -1
          ? ""
          : '<p class="minor">' +
            map.leader +
            " reinforces " +
            map.names[threat] +
            " today. +1 defender.</p>") +
        '<div class="seals">' +
        Array.from(
          { length: map.quota },
          (_, j) =>
            '<i class="' + (j + 1 < s.held.length ? "won" : "") + '"></i>',
        ).join("") +
        "</div>",
      "intro",
    ) +
    '<div class="block town">' +
    row("<h2>" + p.name + "</h2>", '<span class="tag">' + mode + "</span>") +
    "<p>" +
    (won
      ? "Roman ground"
      : p.foes +
        Number(threat === p.i) +
        (s.difficulty === "veteran" ? 1 : 0) +
        " enemy formations · " +
        traits[p.kind]) +
    '</p><p class="minor">' +
    lead +
    "</p></div>" +
    block(
      "Your column · " +
        s.roster.length +
        " / 8" +
        (s.roster.some((u) => u.wins >= 3)
          ? " · " + s.roster.filter((u) => u.wins >= 3).length + " veteran"
          : ""),
      '<div class="roster">' +
        roster +
        '</div><div class="minor">Recruit with denarii · ' +
        (strain ? strain + " strength missing" : "Full strength") +
        "</div>",
      "recruits",
    ) +
    block(
      "March formation",
      '<div class="group">' +
        formations
          .map((x, i) => btn("stance-" + i, x, s.stance === i ? "on" : ""))
          .join("") +
        '</div><p class="minor">' +
        stanceNotes[s.stance] +
        "</p>",
    ) +
    '<div class="footer">' +
    row(
      btn("rest", "Rest a day", "link"),
      '<span class="minor">+3 supply · +2 strength</span>',
    ) +
    btn("march", go, "primary", !ready || !s.roster.length || !s.supply) +
    '<div class="minor" style="text-align:center">March costs 1 day and 1 supply</div></div>'
  );
}
function tactics() {
  const t = s.session.battle,
    p = t.players.attacker;
  const friendly = b.units.filter((a) => a.side === "attacker" && alive(a));
  u =
    friendly.find((a) => a.id === active) ??
    friendly.find((a) => !a.acted && !a.moved) ??
    friendly[0];
  active = u.id;
  choices = {
    id: u.id,
    moves: p.command > 0 && b.ordersRemaining ? reachableHexes(b, u.id) : [],
    targets: p.command > 1 && b.ordersRemaining ? attackableUnits(b, u.id) : [],
  };
  const ok = (a) => dispatchMultiplayerAction(t, "attacker", a).accepted;
  const hand = p.hand
    .map((card, i) => {
      let d = DOCTRINE_DEFS[card.type];
      return btn(
        "card-" + i,
        "<b>" +
          d.title +
          "</b><span>" +
          d.description +
          "</span><small>" +
          d.cost +
          " supply</small>",
        "card",
        !ok({ type: "play-doctrine", instanceId: card.instanceId }),
      );
    })
    .join("");
  const history = t.events.map(eventSummary).filter(Boolean).slice(-3);
  const st = UNIT_STATS[u.type],
    hint = !p.command
      ? "End your turn to refresh Command."
      : choices.targets.length
        ? "Strike a red-ringed enemy for 2 Command."
        : choices.moves.length
          ? "Move to a diamond for 1 Command. Select a blue unit to inspect it."
          : "Select another red formation or end your turn.";
  return (
    '<div class="block">' +
    row("<small>Roman formation</small>", btn("next", "Next ↻", "link")) +
    "<h3>" +
    u.label +
    " · " +
    u.strength +
    "/" +
    u.maxStrength +
    (u.maxStrength > 6 ? " ★" : "") +
    '</h3><p class="minor">Morale ' +
    u.morale +
    " · Move " +
    st.move +
    " · Range " +
    st.range +
    " · Attack " +
    st.attack +
    "</p><p>" +
    hint +
    "</p></div>" +
    '<div class="actions">' +
    btn("rally", "Rally · 1", "", !ok({ type: "rally", unitId: u.id })) +
    btn("surge", "Surge · 2", "", !ok({ type: "surge" })) +
    btn("delegate", "Delegate order") +
    "</div>" +
    (history.length
      ? '<div class="signals" role="log">' + history.join("<br>") + "</div>"
      : "") +
    block(
      p.doctrinePlayed ? "Doctrine used" : "Doctrine · one per turn",
      '<div class="cards">' + hand + "</div>",
      "recruits",
    ) +
    '<div class="footer">' +
    row(
      btn("retreat", "Withdraw", "link"),
      '<span class="minor">' +
        friendly.length +
        " Roman · " +
        b.units.filter((a) => a.side === "defender" && alive(a)).length +
        " enemy</span>",
    ) +
    btn("end", "End turn", "primary") +
    "</div>"
  );
}
function modal(title, body, closable = true) {
  sheet.innerHTML =
    row(
      "<small>SPQR · " + map.region + "</small>",
      closable ? btn("close", "Close ×", "link") : "",
    ) +
    "<h2>" +
    title +
    "</h2>" +
    body;
  if (!sheet.open) sheet.showModal();
  sheet.querySelector("button")?.focus({ preventScroll: true });
  sheet.scrollTop = 0;
}
function report() {
  const r = s.report;
  if (s.phase === "report")
    modal(
      r.win ? "Province taken" : "The line broke",
      "<p>" +
        map.names[r.target] +
        " · " +
        r.rounds +
        " rounds · " +
        r.lost +
        " formations lost.</p><p>" +
        (r.win
          ? "Rome receives " +
            r.gold +
            " denarii." +
            (r.distinction
              ? " Your secondary order earned 12 of them and 15 renown."
              : "")
          : "Your survivors returned to camp. Review your strength before marching again.") +
        "</p>" +
        btn("ack", "Continue", "primary"),
      false,
    );
  if (s.phase === "lost")
    modal(
      "The campaign falters",
      "<p>" +
        (s.morale === 0
          ? "The column has lost heart."
          : s.day >= (s.difficulty === "normal" ? 19 : 14)
            ? "The enemy closed the roads before your arrival."
            : "You have no troops or money left.") +
        " Keep your previous chapters and try this theater again.</p>" +
        btn("retry", "Retry chapter", "primary"),
      false,
    );
  if (s.phase === "chapter")
    modal(
      map.region + " secured",
      "<p>" +
        map.ending +
        "</p><p>" +
        theaters[s.chapter + 1].brief +
        "</p><small>Next · " +
        theaters[s.chapter + 1].title +
        "</small><p>Choose a lasting reward.</p>" +
        [
          "Treasury · +2 denarii per capture",
          "Baggage train · +1 starting supply",
          "Veterans · opening command and momentum",
        ]
          .map((x, i) => btn("advance-" + i, x))
          .join(""),
      false,
    );
  if (s.phase === "victory")
    modal(
      "Triumph in Rome",
      "<p>" +
        map.ending +
        "</p><h3>12 capitals · " +
        s.fame +
        " renown</h3><p>" +
        s.record.filter((r) => r.win).length +
        " victories across " +
        s.record.length +
        " battles. " +
        s.record.reduce((a, r) => a + r.lost, 0) +
        " formations lost.</p><small>The Cavalry of Rome · Luminary Labs</small>" +
        btn("confirm", "Begin another war", "primary") +
        btn("journal", "Read the chronicle"),
      false,
    );
}
function journal() {
  modal(
    "War journal",
    "<small>" +
      map.title +
      " · " +
      map.leader +
      "</small><p>" +
      map.brief +
      "</p><p>Renown " +
      s.fame +
      " · " +
      s.record.length +
      ' battles</p><div class="block">' +
      theaters
        .map((t) =>
          row(
            "<span>" + roman[t.id] + ". " + t.title + "</span>",
            "<small>" +
              (t.id < s.chapter || s.phase === "victory"
                ? "Won"
                : t.id === s.chapter
                  ? "Here"
                  : "—") +
              "</small>",
          ),
        )
        .join("") +
      "</div><h3>Last reports</h3>" +
      s.record
        .slice(-12)
        .reverse()
        .map((r) =>
          row(
            "<span>" + theaters[r.chapter].names[r.target] + "</span>",
            r.win ? "Captured" : "Lost",
          ),
        )
        .join(""),
  );
}
function manual() {
  modal(
    "Field manual",
    "<h3>Secure the road</h3><p>Start in red. Choose a gold-marked neighbor and march. Take the required number of provinces and a road to the star to attack the capital. Every third day a rival moves one reserve to a frontier. Time and morale run out. Rest for supplies, coin and healing. Survivors earn an extra strength slot after three and eight victories. Veterans recover one strength per victory. A destroyed formation loses that experience.</p><h3>Win the engagement</h3><p>C marks cavalry, L marks legions and S marks skirmishers. Their numbers show remaining strength. Select a red unit. Diamonds show legal moves. A red ring means an enemy is in range. Spend 1 Command to move and 2 to attack. You can do each once per formation. Cavalry deals +2 after moving at least two steps into combat. Skirmishers shoot two cells. Woods slow movement and block shots. Rocks and water block the path.</p><p>Play one doctrine each turn. Rally spends 1 Command to restore morale. Surge spends 2 Momentum for 1 Command. Delegate chooses one legal order, including ending the turn. At round 20 the stronger remaining army wins. A tie leaves the defender in control.</p><h3>Controls</h3><p>Drag to pan. Scroll or use + and − to zoom. Arrow keys move between focused provinces. Tab and Enter activate map markers and orders. N selects the next formation. E ends the turn. Escape closes this panel.</p>" +
      btn("close", "Return to command", "primary"),
  );
}
function options() {
  modal(
    "Settings",
    ["music", "sound", "detail", "motion"]
      .map(
        (k, i) =>
          "<label>" +
          [
            "Campaign music",
            "Order sounds",
            "Fine shadows",
            "Camera and weather motion",
          ][i] +
          '<input type="checkbox" data-option="' +
          k +
          '" ' +
          (settings[k] ? "checked" : "") +
          "></label>",
      )
      .join("") +
      '<p class="minor">Autosave is local to this browser. ' +
      scene.stats().provider +
      " · " +
      s.difficulty +
      "</p>" +
      btn("confirm", "New campaign") +
      '<a href="./multiplayer/index.html">Standalone multiplayer</a><a href="./legacy.html">Legacy campaign</a>',
  );
}
function backupView() {
  root.classList.add("flat");
  const labels = root.querySelector(".markers");
  return {
    show() {
      labels.replaceChildren();
      function put(x, z, text, cls, id) {
        const node = document.createElement("button");
        node.dataset.pick = id;
        node.className = cls;
        node.textContent = text;
        node.style.cssText =
          "left:" +
          (50 + x * 5.5) +
          "%;top:" +
          (50 + z * 5.65) +
          "%;transform:translate(-50%,-50%)";
        node.onclick = () => pick(id);
        labels.append(node);
      }
      if (!b)
        map.sites.forEach((p) =>
          put(
            p.x,
            p.z + (p.i === 5 || p.i === 9 ? 0.6 : 0) * (map.id % 2 ? -1 : 1),
            p.name,
            "place " + route(s, p.i) + (s.target === p.i ? " selected" : ""),
            p.i,
          ),
        );
      else {
        choices.moves.forEach((c) =>
          put(...point(c), "◆", "move", "cell:" + key(c.q, c.r)),
        );
        b.units
          .filter(alive)
          .forEach((a) =>
            put(
              ...point(a),
              a.strength,
              "squad " +
                a.side +
                (u.id === a.id ? " selected" : "") +
                (choices.targets.some((x) => x.unitId === a.id)
                  ? " target"
                  : ""),
              "unit:" + a.id,
            ),
          );
      }
    },
    stats: () => ({ provider: "Simplified board" }),
    zoom() {},
    resize() {},
  };
}
async function paint() {
  map = game.getMap();
  b = s.session?.battle.battle;
  const pickBefore = document.activeElement?.dataset.pick,
    prior = document.activeElement?.dataset.ui,
    offset = panel.scrollTop;
  status();
  panel.innerHTML = b ? tactics() : strategic();
  try {
    await scene.show(s, map, choices);
  } catch (err) {
    console.error(err);
    scene = backupView();
    root.querySelector("canvas")?.remove();
    scene.show();
    note("3D unavailable · simplified board");
  }
  if (pickBefore)
    root
      .querySelector('[data-pick="' + pickBefore + '"]')
      ?.focus({ preventScroll: true });
  if (prior)
    panel
      .querySelector('[data-ui="' + prior + '"]')
      ?.focus({ preventScroll: true });
  panel.scrollTop = offset;
  report();
}
async function act(a) {
  if (locked) return;
  locked = true;
  try {
    const prior = s;
    s = await game.command(a);
    if (s.phase !== prior.phase) {
      clearTimeout(timer);
      $("notice").textContent = "";
    }
    if (sheet.open) sheet.close();
    if (!writeSave(storage, s)) $("storage").hidden = false;
    if (
      a.type === "end-turn" ||
      a.type === "march" ||
      a.type === "new" ||
      s.phase !== prior.phase
    ) {
      active = null;
      panel.scrollTop = 0;
    }
    const recent =
      s.session?.battle.events.filter(
        (e) => e.seq > (prior.session?.battle.sequence ?? 0),
      ) ?? [];
    const hits = recent.filter((e) => e.damage);
    cue(hits.length || s.phase === "report");
    await paint();
    if (a.type === "recruit") note(names[a.rank] + " recruited");
    if (a.type === "rest" && s.phase === "map")
      note("Camp rested · strength and supplies restored");
    if (hits.length && b) note(hits.map(eventSummary).join(" · "));
    else if (a.type === "end-turn" && b)
      note("Round " + b.turn + " · your command");
  } catch (err) {
    note(err.message);
    console.error(err);
  } finally {
    locked = false;
  }
}
async function pick(id) {
  if (locked) return;
  audio();
  if (!b) {
    panel.scrollTop = 0;
    return act({ type: "inspect", i: Number(id) });
  }
  const [kind, value] = id.split(":");
  if (kind === "unit") {
    const v = b.units.find((q) => q.id === value);
    if (v.side === "attacker") {
      active = v.id;
      cue();
      await paint();
      return;
    }
    if (choices.targets.some((t) => t.unitId === value))
      return act({ type: "attack", unitId: u.id, targetUnitId: value });
    note(
      v.label +
        " · " +
        v.strength +
        "/" +
        v.maxStrength +
        " · " +
        v.morale +
        " morale · " +
        (s.session.battle.players.attacker.command < 2
          ? "Need 2 Command"
          : "Outside attack range"),
    );
    return;
  }
  const [q, r] = value.split(",").map(Number);
  return act({ type: "move", unitId: u.id, q, r });
}
function action(id) {
  if (!id || locked) return;
  audio();
  const [cmd, arg] = id.split("-");
  const handlers = {
    rest: () =>
      s.day === (s.difficulty === "normal" ? 18 : 13)
        ? modal(
            "Last day",
            "<p>Resting now will end this chapter in defeat. You can still march today.</p>" +
              btn("camp", "Rest anyway"),
          )
        : act({ type: "rest" }),
    camp: () => act({ type: "rest" }),
    help: manual,
    journal,
    settings: options,
    close() {
      sheet.close();
      report();
    },
    in: () => scene.zoom(1.2),
    out: () => scene.zoom(0.84),
    fit: () => scene.zoom(0),
    retreat: () =>
      modal(
        "Withdraw?",
        "<p>Survivors keep their wounds. Lose 21 morale and forfeit the battle.</p>" +
          btn("resign", "Confirm withdrawal", "primary"),
      ),
    confirm: () =>
      modal(
        "Start over?",
        "<p>Starting a new war replaces this campaign.</p>" +
          btn("start-normal", "Standard · 18 days", "primary") +
          btn("start-veteran", "Veteran · 13 days and extra defenders"),
      ),
    start: () => act({ type: "new", difficulty: arg }),
    advance: () => act({ type: "advance", perk: +arg }),
    hire: () => act({ type: "recruit", rank: arg }),
    stance: () => act({ type: "formation", i: +arg }),
    end: () => act({ type: "end-turn" }),
    next: () => {
      const f = b.units.filter((v) => alive(v) && v.side === "attacker");
      pick("unit:" + f[(f.indexOf(u) + 1) % f.length].id);
    },
    card: () =>
      act({
        type: "play-doctrine",
        instanceId: s.session.battle.players.attacker.hand[+arg].instanceId,
      }),
    rally: () => act({ type: "rally", unitId: u.id }),
    delegate: () => {
      const a = advise(s.session.battle);
      if (a.unitId) active = a.unitId;
      return act(a);
    },
  };
  if (Object.hasOwn(handlers, cmd)) handlers[cmd]();
  else if (["march", "ack", "retry", "resign", "surge"].includes(cmd))
    act({ type: cmd });
}
async function boot() {
  const docs = {};
  await Promise.all(
    ["theater", "field", "atelier", "scenery", "effects"].map(async (name) => {
      const res = await fetch(new URL(name + ".nexus", import.meta.url));
      if (!res.ok) throw Error("Missing " + name + " factory");
      docs[name] = await res.json();
    }),
  );
  const saved = readSave(storage);
  engine = await openGame({ ...docs, operations: artOps, state: saved.state });
  game = engine.n.campaign;
  s = game.getState();
  try {
    if (
      !navigator.gpu &&
      !document.createElement("canvas").getContext("webgl2")
    )
      scene = backupView();
    else scene = await createVista(engine, docs, root, pick, settings);
  } catch (error) {
    console.warn("Using simplified board", error);
    scene = backupView();
  }
  engine.installKit(
    kit("presentation", () => ({ frame: paint, stats: () => scene.stats() })),
  );
  engine.installKit(kit("orders", () => ({ pick, action })));
  document.addEventListener("click", (e) =>
    engine.n.orders.action(e.target.closest("[data-ui]")?.dataset.ui),
  );
  sheet.onchange = (e) => {
    settings[e.target.dataset.option] = e.target.checked;
    try {
      storage.setItem("rome.options", JSON.stringify(settings));
    } catch {}
    audio();
    scene.resize();
  };
  sheet.oncancel = (e) => {
    e.preventDefault();
    if (["battle", "map"].includes(s.phase)) sheet.close();
    else report();
  };
  document.addEventListener("keydown", (e) => {
    if (sheet.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (
      e.key.startsWith("Arrow") &&
      document.activeElement?.classList.contains("place")
    ) {
      const from = Number(document.activeElement.dataset.pick),
        origin = map.sites[from];
      const [dx, dz] = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[e.key] ?? [0, 0];
      const score = (p) => {
        const x = p.x - origin.x,
          z = p.z - origin.z,
          dot = dx * x + dz * z;
        return dot > 0.5
          ? Math.hypot(x, z) +
              Math.abs(x * dz - z * dx) * 1.6 +
              (origin.links.includes(p.i) ? 0 : 6)
          : Infinity;
      };
      const next = map.sites
        .filter((p) => isFinite(score(p)))
        .sort((a, b) => score(a) - score(b))[0];
      if (next) {
        e.preventDefault();
        root
          .querySelector('[data-pick="' + next.i + '"]')
          ?.focus({ preventScroll: true });
      }
      return;
    }
    const id = {
      "+": "in",
      "=": "in",
      "-": "out",
      "?": "help",
      ...(b ? { e: "end", n: "next" } : {}),
    }[e.key.toLowerCase()];
    if (id) {
      e.preventDefault();
      action(id);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) music.pause();
    else audio();
  });
  await engine.n.presentation.frame();
  $("boot").hidden = true;
  if (!storage) $("storage").hidden = false;
  if (saved.backup) note("Recovered the previous autosave");
  window.GameHost = Object.freeze({
    getState: game.getState,
    stats: () => engine.n.presentation.stats(),
  });
}
boot().catch((err) => {
  console.error(err);
  $("boot").querySelector("small").textContent =
    "Unable to prepare the field. " + err.message;
});
