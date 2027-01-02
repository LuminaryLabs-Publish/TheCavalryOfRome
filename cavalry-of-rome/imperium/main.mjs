import {bearingsUI,missionPanel,staffPanel,workPanel,results} from "./dispatch-ui.mjs";
import {reserveAvailable,projects} from "./eagles.mjs";
import {placementOp} from "./valley-space.mjs";
import {standardOf,standardName,lossesFor} from "./logistics.mjs";
import {rideSlot} from "./riding.mjs";
import {fieldSurvey} from "./recon.mjs";
import * as frontierUI from "./frontier-view.mjs";
import {validate} from "./campaign.mjs";
import { provinceButton, provinceReport, provinceAction } from "./settlement-view.mjs";
import { fieldBrief, siegePanel } from "./maneuver.mjs";
import { parchment, placeZ } from "./parchment.mjs";
import { createSound } from "./sound.mjs";
import {
  emblem,
  seal,
  smallBanner,
  esc,
  triumph,
  titleArt,
} from "./interface.mjs";
import { theaterOrder } from "./war.mjs";
import { council } from "./council.mjs";
import { strikeReport, marchReport, displayOrders } from "./field-orders.mjs";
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
  fast: false,
  captions: true,
  night: false,
  ambience: true,
  musicVolume: 0.55,
  effectsVolume: 0.75,
  ambienceVolume: 0.55,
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
  atTitle = true,
  hasSave = false,
  returnTo = "",
  timer;
const sound = createSound(settings);
const title = $("title");
function syncScene(view = "") {
  const name =
    view ||
    (atTitle
      ? "title"
      : s.phase === "lost"
        ? "defeat"
        : s.phase === "victory"
          ? "triumph"
          : s.phase === "battle"
            ? "battle"
            : s.phase === "chapter"
              ? "camp"
              : s.phase === "report" && !s.report.win
                ? "defeat"
                : s.morale <= 30 ||
                    s.day >= (s.difficulty === "normal" ? 15 : 10)
                  ? "tension"
                  : "march");
  sound.setScene(
    name,
    map.weather === "sun" && map.biome === "coast" ? "coast" : map.weather,
  );
}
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
  document.body.classList.toggle("engaged", !!b);
  $("heading").innerHTML =
    seal +
    "<span><small>" +
    (s.frontier ? "War "+s.frontier.serial : roman[s.chapter]) +
    " · " +
    map.region +
    "</small><strong>" +
    (b ? map.names[s.target] : map.title) +
    "</strong></span>";
  const order = theaterOrder(s),
    secured = s.held.length - 1;
  const objective =
    secured >= map.quota
      ? "Take " + map.names[10]
      : "Hold " +
        Math.min(secured, map.quota) +
        "/" +
        map.quota +
        "  ·  " +
        map.names[10];
  const plans = council(s);
  $("key").innerHTML =
    (!b && (plans.available || plans.active)
      ? btn(
          "plans",
          emblem("council") +
            "<span>" +
            esc(plans.active?.name || "War council") +
            "</span>",
          "council-link" + (plans.active ? " chosen" : ""),
          false,
          esc(
            plans.active?.effect ||
              "Choose a campaign order before your first march",
          ),
        )
      : "") +
    btn(
      "objective",
      emblem("journal") +
        "<span>" +
        (b ? "Bonus · " + mission(s.chapter, s.target)[0] : frontierUI.objective(s)||objective) +
        "</span>",
      "objective",
      false,
      "Open war journal",
    ) +
    (canRide()?btn("explore","Ride","ride-open",false,"Explore on horseback (R)"):"")+
    (scene.inspect
      ? btn(
          "center",
          emblem("focus"),
          "center",
          false,
          "Inspect selection or return to overview",
        )
      : "");
  $("key")
    .querySelector(".center")
    ?.setAttribute("aria-label", "Inspect selection or return to overview");
  if (!b && order.complete)
    $("key").querySelector(".objective span").textContent += "  ✦";
}
function strategic() {
  const v = map.sites[s.target],
    mode = route(s, s.target),
    ready = mode === "Open",
    missing = Math.max(0, map.quota + 1 - s.held.length),
    owned = mode === "Roman";
  const threat = guardedRoad(s),
    total =
      v.foes + Number(threat === s.target) + Number(s.difficulty === "veteran");
  const info = ready
    ? total + " defenders · " + benefits[v.kind]
    : owned
      ? "Roman territory"
      : mode === "Guarded"
        ? "Take " + missing + " more provinces"
        : "Take an adjacent province";
  const order = theaterOrder(s);
  const selected = order.sites.includes(s.target);
  const first = s.chapter === 0 && !s.record.length;
  const help = !ready
    ? ""
    : threat === s.target
      ? map.leader + " sent a reserve here."
      : selected && !order.complete
        ? order.title + " · " + order.progress
        : first
          ? "Open the flag for a field survey."
          : mission(s.chapter, v.i)[0] + " · +12 denarii";
  const goal = ready
    ? s.supply && s.roster.length
      ? "March on " + v.name
      : "Visit camp"
    : owned
      ? "Held by Rome"
      : "Road closed";
  return (
    '<section class="strategic">' +
    btn(
      "intel",
      smallBanner(roman[s.chapter]) +
        "<span><strong>" +
        v.name +
        "</strong><span>" +
        info +
        "</span><em>" +
        (ready ? help : "View orders") +
        "</em></span>",
      "portrait",
      false,
      "Review orders",
    ) +
    '<div class="stance"><div class="group">' +
    formations
      .map((item, i) =>
        btn(
          "stance-" + i,
          emblem(item.toLowerCase()) + item,
          s.stance === i ? "on" : "",
          false,
          stanceNotes[i],
        ),
      )
      .join("") +
    "</div><p>" +
    stanceNotes[s.stance] +
    "</p></div>" +
    btn(
      "quarters",
      emblem("camp") + "Camp <small>" + s.roster.length + "/8</small>",
      "camp",
    ) +
    '<div class="commit">' +
    btn(
      s.supply && s.roster.length ? "march" : "supply",
      goal,
      "primary",
      !ready,
    ) +
    (ready ? "<small>1 day &nbsp; · &nbsp; 1 supply</small>" : "") +
    "</div></section>"
  );
}
function officer(unit) {
 if(!unit)return "";
 return standardName(standardOf(unit,s.frontier?.serial));
}
function quarters() {
  const troops = s.roster
    .map((r) =>
      row(
        "<strong>" + names[r.type] + (r.wins >= 3 ? " ★" : "") + "<small>"+officer(r)+"</small></strong>",
        r.hp + "/" + capacity(r) + " strength · " + (s.frontier?.veterans[r.id] ?? r.wins ?? 0) + " wins",
      ),
    )
    .join("");
  const hire = ranks
    .map((rank) =>
      btn(
        "hire-" + rank,
        names[rank] + "<small>" + prices[rank] + " denarii</small>",
        "",
        s.roster.length >= 8 || s.gold < prices[rank],
      ),
    )
    .join("");
  modal(
    "Column at camp",
    "<p>" +
      s.roster.length +
      " of 8 formations · " +
      s.gold +
      " denarii</p>" +
      provinceButton(s,map) +
      block("Recruit", '<div class="roster">' + hire + "</div>") +
      block("Survivors", troops || "<p>Recruit before you march.</p>") +
      staffPanel(s,map,btn,block,officer,capacity)+
      "<p>Rest for 3 supply, up to 2 strength per formation, 5 morale and " +
      (5 + s.held.length) +
      " denarii.</p>" +
      btn("rest", "Rest one day", "primary"),
    true,
    "quarters",
  );
}
let roaming=false;
function canRide(){
  return !!scene.ride && !b && !s.frontier?.retired && (s.phase==="map"||!!s.frontier?.outcome);
}
async function startRide(relocate=false,carry=null){
  if(locked||roaming||!canRide())return;
  if(sheet.open)sheet.close();
  roaming=true;
  document.body.classList.add("riding","mounting");
  await new Promise(resolve=>requestAnimationFrame(resolve));
  try{
    await scene.ride({state:s,storage,exit:finishRide,relocate,carry});
  }catch(e){
    console.error(e); finishRide();note("Could not open riding ground");
  }finally{
    document.body.classList.remove("mounting");
  }
}
async function finishRide(intent,site,carry){
  if(!roaming)return;
  roaming=false;
  document.body.classList.remove("riding");
  scene.dismount();
  if(intent==="cross" && s.frontier?.outcome){
    const from=s.frontier;
    await act({type:"frontier-cross",direction:site});
    if(s.frontier.serial===from.serial+1){
      carry.x-=306*(s.frontier.x-from.x);
      carry.z-=261*(s.frontier.z-from.z);
      await act({type:"frontier-ready"});
      await startRide(true,carry);
    }
    return;
  }
  if(s.frontier?.outcome){report();return;}
  if(site!==undefined && s.target!==site)await act({type:"inspect",i:site});
  if(intent==="scout"&&route(s,site)==="Open"){
    await act({type:"survey",site,range:carry.range});
    intel();return;
  }
  if(intent==="march" && route(s,site)==="Open" && s.target===site && s.supply&&s.roster.length){
    await act({type:"march"});
    if(s.phase==="battle"){
      try{storage?.setItem(rideSlot(s)+".contact",contactId(s))}catch{}
    }
  }
  else if(intent==="intel")intel();
}
function contactId(st){
 return JSON.stringify([st.chapter,st.target,st.day,st.frontier?.seed,st.frontier?.serial]);
}
let scoutReport="",survey,dispatch;
function intel() {
  const p = map.sites[s.target],
    open = route(s, s.target) === "Open",
    order = theaterOrder(s);
  modal(
    p.name + " · " + traits[p.kind],
    scoutReport+missionPanel(s,map,dispatch,survey,btn,block,canRide())+"<p>" +
      (open
        ? "Win " +
          benefits[p.kind] +
          ". " +
          mission(s.chapter, p.i)[0] +
          " for 12 bonus denarii."
        : route(s, s.target) === "Roman"
          ? "This province supplies your column."
          : "Control a linked province and meet the capital objective to advance.") +
      "</p>" +
      block(
        order.title,
        "<p>" +
          esc(order.goal) +
          " " +
          esc(order.progress) +
          "</p><p>" +
          esc(order.effect) +
          "</p>",
      ) +
      block(
        "Opposition · " + map.leader,
        "<p>" + esc(order.doctrine) + " " + esc(order.counter) + "</p>",
      ) +
      (canRide()?btn("deploy","Ride from "+p.name,"primary"):"")+
      provinceButton(s,map) + siegePanel(s,btn) +
      btn("back", "Return to command", "primary"),
  );
}
function doctrine(i) {
  const p = s.session.battle.players.attacker,
    card = p.hand[i],
    d = DOCTRINE_DEFS[card.type];
  const ok = dispatchMultiplayerAction(s.session.battle, "attacker", {
    type: "play-doctrine",
    instanceId: card.instanceId,
  }).accepted;
  const why = p.doctrinePlayed
    ? "Doctrine already played this turn."
    : p.supply < d.cost
      ? "Insufficient supply."
      : "Requirements unmet or resource already full.";
  modal(
    d.title,
    "<p>" +
      d.description +
      "</p><p>" +
      d.cost +
      " supply · " +
      p.supply +
      " available</p>" +
      (!ok ? "<p>" + why + "</p>" : "") +
      btn("play-" + i, "Issue doctrine", "primary", !ok),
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
      const legal = ok({ type: "play-doctrine", instanceId: card.instanceId });
      return btn(
        "card-" + i,
        emblem(d.icon === "flag" ? "banner" : d.icon) +
          "<span><b>" +
          d.title +
          "</b><small>" +
          (d.cost ? d.cost + " supply" : "Free") +
          "</small></span>",
        legal ? "card" : "card spent",
        false,
        d.description,
      );
    })
    .join("");
  const target = choices.targets[0],
    forecast =
      choices.targets.length > 1
        ? "Choose a marked enemy · 2 Command."
        : target && strikeReport(b, u.id, target.unitId);
  const hint = !p.command
    ? "End your turn for new orders."
    : forecast
      ? forecast
      : choices.moves.length
        ? u.type === "heavy" && choices.moves.some((c) => c.charge)
          ? "Arrows · ride two hexes for 1 Command."
          : "Choose a diamond to move · 1 Command."
        : "Select the next unit or end your turn.";
  return (
    '<section class="tactics"><div class="formation">' +
    btn(
      "unitinfo",
      emblem({ heavy: "horse", medium: "cohort", light: "sword" }[u.type]) +
        "<span class=unit-label><strong>" +
        esc(u.label) +
        " · " +
        u.strength +
        "/" +
        u.maxStrength +
        '</strong><span id="forecast" role="status">' +
        hint +
        "</span></span>",
      "identity",
    ) +
    btn(
      "next",
      emblem("next") + "<span>Next</span>",
      "next",
      false,
      "Next formation (N)",
    ) +
    "</div>" +
    '<div class="actions">' +
    btn(
      "rally",
      emblem("rally") + "Rally · 1",
      "",
      !ok({ type: "rally", unitId: u.id }),
      "Spend 1 Command and the formation’s turn to recover up to 25 morale",
    ) +
    btn(
      "surge",
      emblem("surge") + "Surge · 2",
      "",
      !ok({ type: "surge" }),
      "Spend 2 momentum for 1 extra Command",
    ) +
    btn(
      "delegate",
      emblem("delegate") + "Delegate",
      "",
      false,
      "Issue one suggested order",
    ) +
    "</div>" +
    '<div class="cards">' +
    hand +
    '</div><div class="conclude">' +
    btn("retreat", "Withdraw", "link") +
    btn("end", "End turn", "primary") +
    "</div></section>"
  );
}
function routeList() {
  const attacks = choices.targets
    .map(({ unitId }, i) => {
      const foe = b.units.find((a) => a.id === unitId);
      const forecast = strikeReport(b, u.id, unitId);
      return forecast
        ? btn("strike-" + i, esc(foe.label) + "<small>" + forecast + "</small>")
        : "";
    })
    .join("");
  const marches = choices.moves
    .map((c, i) => {
      const path = c.path.map((x) => key(x.q, x.r)).join(" → ");
      const description = marchReport(s.session.battle, u, c);
      return btn("ride-" + i, path + "<small>" + description + "</small>");
    })
    .join("");
  return (
    (attacks ? block("Attack · 2 Command", attacks, "routes") : "") +
    (marches
      ? block(
          "Routes from " + key(u.q, u.r) + " · 1 Command",
          marches,
          "routes",
        )
      : "")
  );
}
function unitInfo() {
  const st = UNIT_STATS[u.type],
    events = s.session.battle.events
      .map(eventSummary)
      .filter(Boolean)
      .slice(-6);
  modal(
    esc(u.label)+" · "+officer(s.roster.find(r=>r.id===u.id)),
    "<p>" +
      u.strength +
      "/" +
      u.maxStrength +
      " strength · " +
      u.morale +
      " morale · " +
      st.move +
      " movement · " +
      st.range +
      " range · " +
      st.attack +
      " attack</p>" +
      (s.session.writ?"<p>Field distinction · "+esc(dispatch.text)+"</p>":"")+
      (reserveAvailable(s,u.id)?btn("relief","Call the reserve · 1 Command / 1 campaign supply<small>Restore up to 2 strength, 12 morale and clear 2 fatigue. Once per battle.</small>"):"")+
      fieldBrief(b,u) + routeList() +
      block(
        "Latest orders",
        events.map((x) => "<p>" + esc(x) + "</p>").join("") ||
          "<p>Your command opens the battle.</p>",
      ) +
      btn("back", "Return to battle", "primary"),
  );
}
function modal(name, content, closable = true, kind = "") {
  const prev = sheet.open ? sheet.dataset.kind : "";
  if (prev === "pause" && kind !== "pause") returnTo = "pause";
  if (kind === "pause") returnTo = "";
  sheet.dataset.kind = kind;
  sheet.dataset.closable = String(closable);
  sheet.innerHTML =
    row(
      "<small>SPQR &nbsp; · &nbsp; " +
        (atTitle ? "Rome" : map.region) +
        "</small>",
      closable ? btn("close", "Close " + emblem("close"), "link") : "",
    ) +
    '<h2 id="sheet-title">' +
    name +
    "</h2>" +
    content;
  if (!sheet.open) sheet.showModal();
  sheet.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  sheet.scrollTop = 0;
  syncScene(
    kind === "credits"
      ? "credits"
      : kind === "quarters" || kind === "pause"
        ? "camp"
        : "",
  );
}
function closeSheet() {
  if (sheet.dataset.closable === "false") return;
  if (returnTo === "pause") {
    pause();
    return;
  }
  sheet.close();
  syncScene();
  if (!atTitle) report();
}
function pause() {
  modal(
    "Campaign paused",
    btn("back", "Resume", "primary") +
      btn("records", "War journal") +
      btn("manual", "Field manual") +
      btn("settings", "Settings") +
      btn("credits", "Credits") +
      btn("title", "Return to title", "link") +
      '<p class="minor">' +
      ($("storage").hidden
        ? "Orders saved on this device."
        : "Progress is temporary until this tab closes.") +
      "</p>",
    true,
    "pause",
  );
}
function credits() {
  modal(
    "Credits",
    '<div class="credits">' +
      seal +
      "<h3>The Cavalry of Rome</h3>" +
      block("Game design &amp; production", "Luminary Labs") +
      block(
        "Original score",
        "Music, ambience and sound effects generated with OpenAI Sound<br>Editing and interactive mix · Luminary Labs",
      ) +
      block(
        "Runtime and graphics",
        "NexusEngine 0.0.7 · Luminary Labs · MIT<br>Three.js · three.js authors · MIT",
      ) +
      block(
        "Lettering",
        "Cormorant Garamond · Cormorant Project Authors · SIL OFL 1.1",
      ) +
      '<div class="licenses">' +
      [
        ["NexusEngine", "vendor/NexusEngine.LICENSE"],
        ["Three.js", "vendor/Three.LICENSE"],
        ["Cormorant", "imperium/Cormorant-OFL.txt"],
      ]
        .map(([n, p]) => '<a download href="./' + p + '">' + n + " license</a>")
        .join("") +
      "</div><h3>Thank you for playing</h3><p class=minor>With thanks to the open-source contributors behind our tools.</p></div>" +
      btn("back", atTitle ? "Back to title" : "Return", "primary"),
    true,
    "credits",
  );
}
function newCampaign() {
  modal(
    hasSave ? "Start a new war?" : "The Sabine Road",
    "<p>" +
      (hasSave
        ? "Selecting a difficulty replaces this campaign."
        : theaters[0].brief) +
      "</p>" +
      btn(
        "start-normal",
        "Standard<small>18 days per theater</small>",
        "primary",
      ) +
      btn("start-veteran", "Veteran<small>13 days and extra defenders</small>"),
  );
}
function displayTitle(show) {
  atTitle = show;
  if (sheet.open) sheet.close();
  returnTo = "";
  document.body.classList.toggle("at-title", show);
  document.querySelector("main").inert = show;
  title.hidden = !show;
  title.innerHTML = show ? titleArt() : "";
  if (show) {
    $("entry").innerHTML =
      (hasSave
        ? btn("continue", "Continue" + emblem("arrow"), "start") +
          '<span class="save">' +
          map.region +
          " · Day " +
          s.day +
          " · " +
          (s.difficulty === "normal" ? "Standard" : "Veteran") +
          "</span>"
        : "") +
      btn(
        "begin",
        "New campaign" + (hasSave ? "" : emblem("arrow")),
        hasSave ? "" : "start",
      ) +
      btn("border-menu","Endless frontier") +
      btn("settings", "Settings") +
      btn("credits", "Credits");
  }
  scene.title?.(show);
  scene.resize();
  syncScene();
}
function report() {
  if(frontierUI.report(s,{modal,btn,canRide:canRide()}))return;
  const r = s.report;
  const losses=lossesFor(s.history?.entries.at(-1));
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
        (losses ? block("Lost standards",esc(losses)) : "") +
        results(s,map,block) +
        provinceReport(s,map) +
        (r.councilEffect ? block("War council", esc(r.councilEffect)) : "") +
        (r.objective ? block("Theater order", esc(r.objective)) : "") +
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
        " Earlier victories are safe. Try another approach road, recruit a reserve or switch formations before marching again.</p>" +
        btn("retry", "Retry chapter", "primary") +
        btn("title", "Return to title", "link"),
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
  if (s.phase === "victory") {
    const wins = s.record.filter((r) => r.win).length,
      lost = s.record.reduce((n, r) => n + r.lost, 0),
      objectives = s.record.filter((r) => r.orderEarned).length;
    modal(
      "Triumph in Rome",
      triumph(s, roman) +
      "<p>"+s.record.filter(a=>a.citation).length+" field distinctions · "+s.roster.filter(a=>a.wins>=3).length+" veteran standards return.</p>" +
        "<p>" +
        map.ending +
        "</p>" +
        "<p>" +
        (s.difficulty === "normal" ? "Standard" : "Veteran") +
        " · " +
        s.fame +
        " renown · " +
        objectives +
        " of 12 special orders · " +
        wins +
        " victories · " +
        lost +
        " formations lost.</p>" +
        btn("credits", "View credits", "primary") +
        btn("border-menu","Ride beyond the frontier") +
        btn("records", "Read the chronicle") +
        btn("confirm", "Begin another war") +
        btn("title", "Return to title", "link"),
      false,
      "triumph",
    );
  }
}
function councilOrders() {
  const { question, active, options, available, index } = council(s);
  if (!available)
    return active
      ? block(esc(active.name), esc(active.effect), "standing-order")
      : "";
  const proposals = options
    .map((option, i) =>
      btn(
        "council-" + i,
        smallBanner(roman[i]) +
          "<span><strong>" +
          esc(option.name) +
          "</strong>" +
          esc(option.effect) +
          "</span>",
        "proposal" + (index === i ? " ratified" : ""),
        index === i,
      ),
    )
    .join("");
  return (
    '<p class="question">' +
    esc(question) +
    '</p><div class="proposals">' +
    proposals +
    "</div>" +
    '<p class="minor">The first march makes your choice final for this theater.</p>' +
    (active ? btn("council-reset", "Revoke order", "link") : "")
  );
}
function plans() {
  modal(
    "War council",
    "<small>" +
      map.title +
      "</small><p>" +
      esc(map.brief) +
      "</p>" +
      councilOrders() +
      btn("back", "Return to the map", "link"),
    true,
    "council",
  );
}
function journal() {
  const order = theaterOrder(s);
  modal(
    "War journal",
    "<small>" +
      map.title +
      " · " +
      map.leader +
      "</small><p>" +
      map.brief +
      "</p>" +
      (council(s).available || council(s).active
        ? "<h3>War council</h3>" + councilOrders()
        : "") +
      block(
        order.title + " · " + order.progress,
        "<p>" +
          esc(order.goal) +
          " " +
          esc(order.effect) +
          "</p><p>" +
          esc(order.doctrine) +
          " " +
          esc(order.counter) +
          "</p>",
      ) +
      "<p>Renown " +
      s.fame +
      " · " +
      s.record.length +
      ' battles</p><div class="block">' +
      theaters
        .map((t) => {
          const choice = council(s, t.id).active;
          return row(
            "<span>" +
              roman[t.id] +
              ". " +
              t.title +
              (choice
                ? "<small class='decree'>" + esc(choice.name) + "</small>"
                : "") +
              "</span>",
            "<small>" +
              (t.id < s.chapter || s.phase === "victory"
                ? "Won"
                : t.id === s.chapter
                  ? "Here"
                  : "—") +
              "</small>",
          );
        })
        .join("") +
      "</div>" +
      (s.history?.entries.some(e=>e.lostStandards?.length) ?
       block("Lost standards", s.history.entries.filter(e=>e.lostStandards?.length).slice(-8).reverse()
        .map(e=>"<p>"+esc(theaters[e.chapter].names[e.site])+" · "+esc(lossesFor(e))+"</p>").join("")) : "") +
      "<h3>Last reports</h3>" +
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
function atlas() {
  if (b || atTitle || roaming) return;
  const places=map.sites.map(p=>{
    const state=route(s,p.i);
    return '<button class="place '+state+(p.i===s.target?" selected":"")+'" data-ui="locate-'+p.i+
      '" style="left:'+(50+p.x*5.5)+'%;top:'+(50+placeZ(p,map)*7.25)+'%" aria-label="'+esc(p.name+" · "+state)+'">'+p.i+'</button>';
  });
  const list=map.sites.map(p=>btn("locate-"+p.i,'<b>'+p.i+'</b> '+esc(p.name)+'<small>'+route(s,p.i)+'</small>',p.i===s.target?"selected":"")).join("");
  modal("Campaign atlas",'<div class="survey-chart">'+places.join("")+'</div><div class="survey-stops">'+list+'</div><p>Choose a standard to return to the terrain. Scouting costs no supplies.</p>',true,"atlas");
  parchment(sheet.querySelector(".survey-chart")).draw(map,null,s);
}
function manual() {
  modal(
    "Field manual",
    "<h3>Your first campaign</h3><p>Choose Tibur for supplies or Fidenae for coin. Select the same road twice to inspect it. On horseback press V near an open standard to scout. Choose a wing for the cavalry. In battle select an allied formation, then a diamond to move or swords to strike. From round two, an injured formation can call the reserve once per battle for 1 Command and 1 campaign supply.</p><p>Visit Camp to construct buildings, appoint veterans, and offer prisoner terms. Open a province to choose an optional field distinction.</p><h3>Survey the valley</h3><p>Drag or use WASD to travel. Right-drag or Shift-drag to turn and tilt. Pinch to zoom. Use Q and E to orbit before battle. Atlas (C) locates any province. The compass resets your view.</p><h3>Ride the world</h3><p>Press R or choose Ride to resume scouting. To start at a different province open its flag and select Ride from there. Use WASD, arrows or the touch stick. Drag to orbit and scroll to zoom. C opens the riding atlas, N cycles local waypoints, F turns toward the bearing, Shift gallops and Escape returns. A scouting ride is free. Choose Engage near an open site to spend a march. Other theaters can be scouted before their chapter. After a frontier settlement, ride to a marked border road and confirm the crossing to open a new war.</p><h3>Read the land</h3><p>Open a standard for its terrain and orders. A steep ascent costs movement. Forests and crests can block a shot. Use a Screen to scout, a Line to hold and a Wedge on clear ground. Check a formation for fatigue and support. Tap the march or press Space to skip the ride.</p><h3>Govern a province</h3><p>In Camp, open Provinces to see routes and stocks. Post a patrol, repair a road or negotiate passage. Convoys advance at dawn. Open a capital’s flag before marching to choose siege terms.</p><h3>Beyond Rome</h3><p>Finish the story to carry veterans beyond Rome or begin a separate expedition from the title. Complete public works or seize key towns to negotiate. Win, settle or lose the war, then choose a border road. Retire through the frontier orders.</p><h3>Secure the road</h3><p>Before your first march in each theater, open War council to choose an optional standing order. You can change it until your first battle.</p><p>Start in red. Choose a gold-marked neighbor and march. Take the required number of provinces and a road to the star to attack the capital. Every third day a rival moves one reserve to a frontier. Time and morale run out. Rest for supplies, coin and healing. Survivors earn an extra strength slot after three and eight victories. Veterans recover one strength per victory. A destroyed formation loses that experience.</p><h3>Win the engagement</h3><p>C marks cavalry, L marks legions and S marks skirmishers. Open your formation name for its full list of routes and strike forecasts. Their numbers show remaining strength. Select a red unit. Diamonds show legal moves. The chevrons mark rides long enough for a charge. Hover a destination or focus it to preview your route. The bar under each unit shows its remaining strength. A red ring means an enemy is in range. Spend 1 Command to move and 2 to attack. You can do each once per formation. Cavalry gains +2 on a clear two-step run into a forward target. Steep climbs, tight turns, woods and fatigue can spoil it. Open a formation for supply and visibility. Skirmishers shoot two cells. Woods slow movement and block shots. Rocks and water block the path.</p><p>Play one doctrine each turn. Rally spends 1 Command to restore morale. Surge spends 2 Momentum for 1 Command. Delegate chooses one legal order, including ending the turn. At round 20 the stronger remaining army wins. A tie leaves the defender in control.</p><h3>Controls</h3><p>Drag to pan. Scroll or use + and − to zoom. In 3D, use the crosshair or press I for a close view of the selected province or formation. Repeat to return to the overview. Arrow keys move between focused provinces. Tab and Enter activate map markers and orders. N selects the next formation. E ends the turn. Escape closes this panel.</p>" +
      btn("back", "Return to command", "primary"),
  );
}
function options() {
  const toggles = [
    ["music", "Music", "musicVolume"],
    ["sound", "Command effects", "effectsVolume"],
    ["ambience", "Ambience", "ambienceVolume"],
    ["night", "Night mix · quieter peaks"],
    ["detail", "High detail and shadows"],
    ["motion", "Camera and weather motion"],
    ["fast", "Fast orders"],
    ["captions", "Battle captions"],
  ];
  modal(
    "Settings",
    toggles
      .map(
        ([k, label, slider]) =>
          '<div class="option"><label>' +
          label +
          '<input type="checkbox" data-option="' +
          k +
          '" ' +
          (settings[k] ? "checked" : "") +
          "></label>" +
          (slider
            ? '<input aria-label="' +
              label +
              ' level" type="range" min="0" max="100" value="' +
              Math.round(settings[slider] * 100) +
              '" data-option="' +
              slider +
              '">'
            : "") +
          "</div>",
      )
      .join("") +
      '<p class="minor">' +
      scene.stats().provider +
      " · Autosaves stay in this browser.</p>" +
      (!atTitle&&s.frontier?btn("border-export","Export expedition"):
        ((!atTitle||readSave(storage).state?btn("storyexport","Export story checkpoint"):"")+btn("storyimport","Restore story file"))) +
      (atTitle ? "" : btn("confirm", "New campaign")) +
      '<div class="licenses"><a href="./multiplayer/index.html">Standalone multiplayer</a><a href="./legacy.html">Legacy campaign</a></div>',
  );
}
function backupView() {
  root.querySelector("canvas")?.remove();
  root.classList.add("flat");
  const paper = parchment(root);
  const labels = root.querySelector(".markers");
  return {
    preview: paper.preview,
    show() {
      paper.draw(map, b, s);
      labels.replaceChildren();
      function put(x, z, text, cls, id) {
        const node = document.createElement("button");
        node.dataset.pick = id;
        node.className = cls;
        if (cls.includes("squad")) {
          const current = b.units.find((a) => id === "unit:" + a.id);
          node.setAttribute(
            "aria-label",
            (current.side === "attacker" ? "Roman " : "Enemy ") +
              current.label +
              " · " +
              current.strength +
              " strength",
          );
        }
        if (cls.includes("place"))
          node.setAttribute("aria-label", text + " · " + route(s, id));
        if (cls.includes("place")) node.append(document.createElement("i"));
        node.append(String(text));
        // Percent offsets inside translate are based on the badge itself.
        // Keep even the longest province names within the viewport.
        const left = 50 + x * 5.5;
        node.style.left = left + "%";
        node.style.top =
          "max(min(68px, 21%), " + (50 + z * (b ? 5.65 : 7.25)) + "%)";
        node.style.transform =
          "translate(clamp(calc(3px - " +
          left +
          "vw), -50%, calc(" +
          (100 - left) +
          "vw - 100% - 3px)), -50%)";
        node.onclick = () => pick(id);
        labels.append(node);
      }
      if (!b)
        map.sites.forEach((p) =>
          put(
            p.x,
            placeZ(p, map),
            p.name + (p.i === 10 ? " ✦" : ""),
            "place " +
              route(s, p.i) +
              (p.i === 10 ? " capital" : "") +
              (s.target === p.i ? " selected" : ""),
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
              { heavy: "C", medium: "L", light: "S" }[a.type] +
                " " +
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
async function paint(events = []) {
  map = game.getMap();
  b = s.session?.battle.battle;
  const pickBefore = document.activeElement?.dataset.pick,
    prior = document.activeElement?.dataset.ui,
    offset = panel.scrollTop;
  [survey,dispatch]=await Promise.all([game.scout(),game.dispatch()]);
  scoutReport=fieldSurvey(survey);
  status();
  scene.preview?.([]);
  panel.innerHTML = b ? tactics() : strategic();
  bearingsUI($("roads"),s,map,dispatch,u);
  for (const [i, option] of panel.querySelectorAll(".group button").entries())
    option.setAttribute("aria-pressed", String(i === s.stance));
  try {
    await scene.show(s, map, { ...(b ? choices : {}), events });
  } catch (err) {
    console.error(err);
    scene = backupView();
    root.querySelector("canvas")?.remove();
    scene.show();
    note("3D unavailable · simplified board");
  }
  if (b)
    displayOrders({
      game: s.session.battle,
      unit: u,
      choices,
      scene,
      labels: root.querySelector(".markers"),
      forecast: $("forecast"),
    });
  if (pickBefore) {
    const same = [...root.querySelectorAll("[data-pick]")].find(
      (el) => el.dataset.pick === pickBefore,
    );
    (same || root.querySelector(".selected"))?.focus({ preventScroll: true });
  }
  if (prior)
    panel
      .querySelector('[data-ui="' + prior + '"]')
      ?.focus({ preventScroll: true });
  panel.scrollTop = offset;
  if (!atTitle) {
    syncScene();
    report();
  }
}
async function act(a) {
  if (locked) return;
  locked = true;
  try {
    const prior = s;
    s = await game.command(a);
    if(a.type==="new"||a.type==="frontier-new"||a.type==="retry"||a.imported){
      try{storage?.removeItem(rideSlot(s));storage?.removeItem(rideSlot(s)+".contact")}catch{}
    }
    if (s.phase !== prior.phase) {
      clearTimeout(timer);
      $("notice").textContent = "";
    }
    if (sheet.open) sheet.close();
    hasSave = true;
    returnTo = "";
    if (atTitle) displayTitle(false);
    if (!(s.frontier?frontierUI.save(storage,s,validate):writeSave(storage,s))) $("storage").hidden = false;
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
      prior.phase === "battle" && s.phase === "report"
        ? s.report.events || []
        : (s.session?.battle.events.filter(
            (e) => e.seq > (prior.session?.battle.sequence ?? 0),
          ) ?? []);
    const hits = recent.filter((e) => e.damage);
    const cue = {
      reinforce:"horn",appoint:"standard",survey:"page",approach:"march",exchange:"rally",build:"coin",pledge:"card",
      council: "standard",
      inspect: "standard",
      formation: "click",
      march: "march",
      recruit: "recruit",
      rest: "rest",
      rally: "rally",
      surge: "horn",
      "play-doctrine": "card",
      advance: "coin",
      retry: "march",
      new: "horn",
      "end-turn": "horn",
    }[a.type];
    if (s.phase === "report") sound.play(s.report.win ? "win" : "defeat");
    else if (cue) sound.play(cue);
    if(a.type==="march" && scene.march) {
      try {await scene.march(prior,s);}
      catch(e) {console.warn("March view interrupted",e);}
    }
    await paint(recent);
    if (a.type === "new")
      note(
        "Take " + map.quota + " provinces, then seize " + map.names[10] + ".",
      );
    if (a.type === "march" && !s.record.length)
      note("Move a unit, then strike a marked enemy.");
    if (a.type === "council") {
      note(council(s).active?.effect || "Standing order revoked");
      root.querySelector('[data-ui="plans"]')?.focus({ preventScroll: true });
    }
    if(a.type==="build")note(projects[a.kind]+" completed at "+map.names[a.i]);
    if(a.type==="reinforce")note("Reserve arrived · 1 supply spent");
    if(a.type==="appoint")note(s.staff.legate?"Command assigned":"Officer relieved");
    if(a.type==="exchange")note(a.choice==="release"?"Prisoner released":"A soldier returned to the ranks");
    if (a.type === "recruit") note(names[a.rank] + " recruited");
    if(a.type==="province") note("Provincial order issued · "+map.sites[a.i].name);
    if (a.type === "rest" && s.phase === "map")
      note("Camp rested · strength and supplies restored");
    if(a.type==="ack"&&prior.phase==="report"){
      try{
        const key=rideSlot(prior)+".contact",resume=storage?.getItem(key)===contactId(prior);
        storage?.removeItem(key);
        if(resume&&!prior.report.win&&canRide()&&!s.frontier?.outcome)setTimeout(()=>{if(!atTitle&&!sheet.open)startRide()},0);
      }catch{}
    }
    if(settings.captions&&b&&a.type==="march"&&s.session.wing)
      note("Cavalry deployed on the "+(s.session.wing===1?"left":"right"));
    if (settings.captions&&hits.length && b) note(hits.map(eventSummary).join(" · "));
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
  sound.unlock();
  if (!b) {
    panel.scrollTop = 0;
    return act({ type: "inspect", i: Number(id) });
  }
  const [kind, value] = id.split(":");
  if (kind === "unit") {
    const v = b.units.find((q) => q.id === value);
    if (v.side === "attacker") {
      active = v.id;
      sound.play("click");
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
  if (!id || locked || roaming) return;
  sound.unlock();
  if(id==="storyexport"){
    const story=atTitle?readSave(storage).state:s;
    if(story&&!story.frontier)frontierUI.download(story);
    return;
  }
  if(id==="storyimport")return frontierUI.offerFile({validate,btn,modal,act},true);
  if(id==="relief"&&b&&u)return act({type:"reinforce",id:u.id});
  const [order,index,more]=id.split("-");
  if(s.phase==="map"&&!atTitle){
    if(id==="allroads")return atlas();
    if(id==="commitwing")return act({type:"march"});
    if(order==="road"){
      if(s.target===+index){scene.locate?.(s.target);return intel();}
      return pick(+index).then(()=>{if(s.target===+index)scene.locate?.(+index)});
    }
    if(order==="wing"||order==="writ"){
      return act(order==="wing"?{type:"approach",lane:+index}:{type:"pledge"}).then(()=>{if(s.phase==="map")intel()});
    }
    if(order==="staff")return quarters();
    if(order==="manage")return modal("Engineer corps",workPanel(s,map,+index,btn,block)+btn("staff","Return to camp"));
    if(order==="works")return act({type:"build",i:+index,kind:+more});
    if(order==="terms")return act({type:"exchange",choice:index});
    if(order==="legate")return act({type:"appoint",id:s.roster[+index]?.id});
  }
  if(frontierUI.action(id,s,{modal,btn,act,storage,readSave,validate,note,scoutReport,mission:()=>missionPanel(s,map,dispatch,survey,btn,block,canRide())}))return;
  if(provinceAction(id,s,map,modal,act)) return;
  const [cmd, arg] = id.split("-");
  if (
    [
      "journal",
      "plans",
      "settings",
      "help",
      "credits",
      "pause",
      "unitinfo",
      "intel",
      "quarters",
    ].includes(cmd)
  )
    sound.play("page");
  else if (
    [
      "in",
      "out",
      "fit",
      "close",
      "begin",
      "continue",
      "card",
      "next",
      "center",
    ].includes(cmd)
  )
    sound.play("click");
  const handlers = {
    atlas,
    locate:async()=>{sheet.close();await pick(+arg);scene.locate?.(+arg);},
    left:()=>scene.turn?.(.32),
    right:()=>scene.turn?.(-.32),
    explore:()=>startRide(),
    deploy:()=>startRide(true),
    supply: quarters,
    plans,
    council: () => act({ type: "council", i: arg === "reset" ? null : +arg }),
    records: journal,
    siege:()=>act({type:"siege",plan:arg}),
    objective: journal,
    begin: newCampaign,
    credits,
    pause,
    intel,
    unitinfo: unitInfo,
    ride: () => {
      const c = choices.moves[arg];
      return pick("cell:" + key(c.q, c.r));
    },
    strike: () => pick("unit:" + choices.targets[arg].unitId),
    quarters,
    title: () => displayTitle(true),
    continue: async () => {
      displayTitle(false);
      await paint();
    },
    center: () => {
      if (b) scene.inspect?.(...point(u));
      else {
        const p = map.sites[s.target];
        scene.inspect?.(p.x, p.z);
      }
    },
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
    manual,
    journal,
    settings: options,
    close: closeSheet,
    back: closeSheet,
    in: () => scene.zoom(1.2),
    out: () => scene.zoom(0.84),
    fit: () => scene.zoom(0),
    retreat: () =>
      modal(
        "Withdraw?",
        "<p>Survivors keep their wounds. Lose 21 morale and forfeit the battle.</p>" +
          btn("resign", "Confirm withdrawal", "primary"),
      ),
    confirm: newCampaign,
    start: () => act({ type: "new", difficulty: arg }),
    advance: () => act({ type: "advance", perk: +arg }),
    hire: () => act({ type: "recruit", rank: arg }),
    stance: () => act({ type: "formation", i: +arg }),
    end: () => act({ type: "end-turn" }),
    next: () => {
      const f = b.units.filter((v) => alive(v) && v.side === "attacker");
      pick("unit:" + f[(f.indexOf(u) + 1) % f.length].id);
    },
    card: () => doctrine(+arg),
    play: () =>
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
    ["theater", "field", "atelier", "scenery", "effects", "landscape", "settlement", "maneuver", "siege", "routes", "aftermath", "frontier","roam","range","valley","eagles"].map(async (name) => {
      const res = await fetch(new URL(name + ".nexus", import.meta.url));
      if (!res.ok) throw Error("Missing " + name + " factory");
      docs[name] = await res.json();
    }),
  );
  const saved = readSave(storage);
  engine = await openGame({ ...docs, operations: [...artOps,placementOp], state: saved.state });
  game = engine.n.campaign;
  s = game.getState();
  try {
    if (
      !navigator.gpu &&
      !document.createElement("canvas").getContext("webgl2")
    )
      scene = backupView();
    else scene = await createVista(engine, docs, root, pick, settings, sound);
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
  sheet.oninput = (e) => {
    const k = e.target.dataset.option;
    if (!Object.hasOwn(settings, k)) return;
    settings[k] =
      e.target.type === "range"
        ? Number(e.target.value) / 100
        : e.target.checked;
    try {
      storage.setItem("rome.options", JSON.stringify(settings));
    } catch {}
    document.body.classList.toggle("still", !settings.motion);
    sound.sync();
    if (["motion", "detail"].includes(k)) scene.resize();
  };
  sheet.oncancel = (e) => {
    e.preventDefault();
    closeSheet();
  };
  document.addEventListener("keydown", (e) => {
    if (roaming || atTitle || sheet.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat)
      return;
    if (e.key === "Escape") {
      pause();
      return;
    }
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
      ...(canRide()?{r:"explore"}:{}),
      ...(!b?{c:"atlas"}:{}),
      ...(scene.inspect ? { i: "center" } : {}),
      ...(b ? { e: "end", n: "next" } : {}),
    }[e.key.toLowerCase()];
    if (id) {
      e.preventDefault();
      action(id);
    }
  });
  document.addEventListener("visibilitychange", () => sound.sync());
  document.body.classList.toggle("still", !settings.motion);
  hasSave = !!saved.state;
  map = game.getMap();
  displayTitle(true);
  await engine.n.presentation.frame();
  $("boot").hidden = true;
  if (!storage) $("storage").hidden = false;
  if (saved.backup && hasSave)
    $("entry").querySelector(".save").textContent += " · Recovered";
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
