import { provinceButton } from "./settlement-view.mjs";
import { siegePanel } from "./maneuver.mjs";
// The story slot remains owned by campaign.mjs. Keep its completed victory
// intact even when a new expedition is imported, retired or out of storage.
const slot = "rome.frontier.1";
const backup = slot + ".backup";
function decode(raw, validate) {
  if (!raw || raw.length > 16 * 1024 * 1024)
    throw Error("Unrecognized expedition");
  const state = JSON.parse(raw);
  if (!state.frontier) throw Error("Expected a frontier save");
  return validate(state);
}
export function readFrontier(storage, validate) {
  for (const key of [slot, backup]) {
    try {
      return {
        state: decode(storage.getItem(key), validate),
        backup: key === backup,
      };
    } catch {
      /* try the last validated revision */
    }
  }
  return {};
}
let unsaved = false;
export function save(storage, s, validate) {
  if (!s?.frontier) return false;
  try {
    const next = JSON.stringify(validate(s));
    decode(next, validate);
    const previous = storage.getItem(slot);
    if (previous && previous !== next) {
      let valid = false;
      try {
        decode(previous, validate);
        valid = true;
      } catch {}
      if (valid) storage.setItem(backup, previous);
    }
    storage.setItem(slot, next);
    unsaved = storage.getItem(slot) !== next;
  } catch {
    unsaved = true;
  }
  return !unsaved;
}

import {
  frontWindow,
  neighbors,
  powers,
  crises,
  sectorAt,
} from "./frontier-map.mjs";
import { frontierMap, optionsFor } from "./frontier.mjs";
import { theaterOrder, theaters, benefits, mission } from "./war.mjs";
import { council } from "./council.mjs";

const cap = (word) => word[0].toUpperCase() + word.slice(1);
const label = { victory: "Victory", treaty: "Treaty", defeat: "Defeat" };
const climate = [
  "#b5c184",
  "#d4caa3",
  "#d59e69",
  "#c9c7be",
  "#89a67d",
  "#8aae85",
  "#aba88a",
  "#c4b88a",
  "#d0b178",
  "#deb878",
  "#dbbc76",
  "#bab27d",
];
const season = (f) =>
  ["Spring", "Summer", "Autumn", "Winter"][Math.floor(f.turn / 8) % 4];
export const objective = (s) =>
  s.frontier
    ? "Frontier · " +
      Math.min(s.held.length - 1, s.frontier.war.quota) +
      "/" +
      s.frontier.war.quota
    : "";

function atlas(f) {
  const cells = frontWindow(f.seed, f.x, f.z).map((c) => {
    const visited = f.regions[c.key];
    const here = f.x === c.x && f.z === c.z;
    const dx = c.x - f.x,
      dz = c.z - f.z;
    const dir =
      Math.abs(dx) + Math.abs(dz) === 1
        ? dx > 0
          ? "E"
          : dx < 0
            ? "W"
            : dz > 0
              ? "S"
              : "N"
        : "";
    const title = c.region + (visited ? " · " + label[visited.outcome] : "");
    return (
      '<span title="' +
      title +
      '" class="' +
      (here
        ? "here"
        : (c.near ? "near " : "") +
          (visited ? "past " : "") +
          (c.river ? "border-river" : "")) +
      '" style="' +
      (here ? "" : "background-color:" + climate[c.chapter]) +
      '">' +
      (here ? "✦" : dir || (visited ? "•" : "")) +
      "</span>"
    );
  });
  return (
    '<div class="border-atlas" role="img" aria-label="Local provinces. North is up. The star marks your army.">' +
    cells.join("") +
    '</div><p class="minor">Star · your army &nbsp; Red border · prior campaign &nbsp; Blue · river</p>'
  );
}

function history(f) {
  const entries = f.history.map((h) => {
    const [x, z] = h.key.split("/").map(Number);
    const region = sectorAt(f.seed, x, z).region;
    return (
      "<li><span>" +
      h.war +
      " · " +
      region +
      "</span><span>" +
      label[h.outcome] +
      "</span></li>"
    );
  });
  return (
    "<p>" +
    f.wins +
    " victories · " +
    f.treaties +
    " treaties · " +
    f.losses +
    " defeats<br>" +
    f.battles +
    " battles · " +
    f.fallen +
    " formations lost · " +
    f.glory +
    " renown</p>" +
    (f.legacy
      ? "<p>From Rome · " +
        f.legacy.victories +
        " victories, " +
        f.legacy.renown +
        " renown.</p>"
      : "") +
    (entries.length
      ? '<ul class="border-log">' + entries.join("") + "</ul>"
      : "")
  );
}

const heading = (f) =>
  '<div class="over">' +
  season(f) +
  " · War " +
  f.serial +
  " · " +
  f.war.sector.region +
  "</div>";
function roads(f, btn) {
  return (
    '<div class="border-roads">' +
    Object.entries(neighbors)
      .map(([direction, [dx, dz]]) => {
        const c = sectorAt(f.seed, f.x + dx, f.z + dz);
        const cost = f.war.sector.borders[direction].cost;
        const note = f.regions[c.key] ? "Return" : "Travel";
        return btn(
          "border-" + direction,
          cap(direction) +
            " · " +
            c.region +
            "<small>" +
            note +
            " · " +
            cost +
            " supply</small>",
        );
      })
      .join("") +
    "</div>"
  );
}

function local(s, words) {
  const map = frontierMap(s),
    t = theaters[s.chapter];
  let line = words
    .replaceAll(t.leader, map.leader)
    .replaceAll(t.region, map.region);
  // Replace original contract place names in one pass, so a generated name
  // can never accidentally be replaced again.
  const names = new RegExp(
    "\\b(" +
      t.names
        .slice()
        .sort((a, b) => b.length - a.length)
        .join("|") +
      ")\\b",
    "g",
  );
  return line.replace(names, (name) => map.names[t.names.indexOf(name)]);
}
function brief(s, { btn, modal }, intro = false) {
  const f = s.frontier,
    w = f.war,
    map = frontierMap(s),
    conditions = optionsFor(s);
  const [title, issue, work, agreement] = crises[w.kind];
  const old = f.regions[w.sector.key];
  const active = s.phase === "map" && !f.outcome && !f.retired;
  const target = map.names[w.target];
  const open = s.day <= w.deadline;
  const passage = conditions.debt
    ? "Your last treaty needs a guarantee. Secure " + target + " first."
    : !conditions.supported && !f.works
      ? "Complete the works or secure " + target + " to negotiate."
      : conditions.supported
        ? "You hold " + target + ". The council waives the fee."
        : "The council asks 12 denarii.";
  const order = theaterOrder(s);
  const current = order.title + " · " + order.progress;
  const pactText = w.kind === 0 ? "Negotiate ferry access" : agreement;
  const carry = f.history[0]?.outcome;
  const recent =
    carry === "treaty"
      ? "Your previous treaty brings one supply and costs ten denarii in dues."
      : carry === "victory"
        ? "The last victory adds sixteen denarii to the treasury."
        : carry === "defeat"
          ? "After the last retreat the new levy starts ten morale lower."
          : "";
  const condition = old
    ? "<p>Visit " +
      (old.visits + 1) +
      " · Last result here was " +
      label[old.outcome].toLowerCase() +
      ". " +
      (old.works ? "The works still stand. " : "") +
      (old.towns?.filter((t) => t[4]).length || 0) +
      " towns bear scars.</p>"
    : "";
  const back = intro
    ? btn("border-ready", "Ride out", "primary")
    : btn("back", "Return", "primary");
  modal(
    title,
    heading(f) +
      "<p>" +
      powers[w.rival] +
      " · " +
      map.leader +
      "</p><p>" +
      issue +
      "</p>" +
      condition +
      '<div class="border-choice"><b>Take the capital</b><p>Hold ' +
      map.quota +
      " provinces and an adjacent road, then take " +
      map.names[10] +
      " by day " +
      (s.difficulty === "veteran" ? 13 : 18) +
      ".</p></div>" +
      '<div class="border-choice"><b>Settle by day ' +
      w.deadline +
      "</b><p>" +
      (open ? passage : "The envoys have gone. Take the capital.") +
      "</p></div>" +
      (active && open && !f.works
        ? "<p>Works at " +
          target +
          " restore the road, deliver grain, raise trust and offer safe passage.</p>"
        : "") +
      (active && open
        ? (f.works
            ? '<p class="border-state">Works complete · Road open · +1 supply on your next visit</p>'
            : btn(
                "border-works",
                work + "<small>" + w.price + " denarii · 1 supply</small>",
                "",
                !conditions.work,
              )) +
          btn(
            "border-pact",
            pactText + "<small>End this war with a treaty</small>",
            "",
            !conditions.pact,
          )
        : "") +
      back +
      (recent ? "<p>" + recent + "</p>" : "") +
      "<h3>" +
      current +
      "</h3><p>" +
      local(s, order.goal + " " + order.effect) +
      "</p>" +
      "<p>" +
      local(s, order.doctrine + " " + order.counter) +
      "</p>" +
      atlas(f) +
      history(f) +
      btn("border-menu", "Expedition saves", "link") +
      (active ? btn("border-end", "Retire this command", "link") : ""),
    !intro,
    "frontier",
  );
}
export function report(s, ui) {
  const f = s.frontier;
  if (!f) return false;
  const { modal, btn } = ui;
  if (f.retired) {
    modal(
      "The standards return",
      heading(f) +
        history(f) +
        btn("border-export", "Export chronicles") +
        btn("title", "Return to title", "primary"),
      false,
      "frontier",
    );
    return true;
  }
  if (f.outcome) {
    const body =
      f.outcome === "victory"
        ? "Your garrison holds the capital. The next march carries spoils."
        : f.outcome === "treaty"
          ? "The council has signed. The treaty changes the next shipment and the terms of your next negotiation."
          : "You have lost this province. A new levy waits on the border.";
    modal(
      label[f.outcome] + " in " + f.war.sector.region,
      heading(f) +
        "<p>" +
        body +
        "</p><h3>Choose a border road</h3>" +
        (ui.canRide ? btn("explore","Ride to a border road","primary") : "") +
        roads(f, btn) +
        "<p>The journey is paid from the next column’s ten supply.</p>" +
        atlas(f) +
        history(f) +
        btn("border-export", "Export expedition") +
        btn("border-end", "Retire this command", "link") +
        btn("title", "Return to title", "link"),
      false,
      "frontier",
    );
    return true;
  }
  if (f.briefing) {
    brief(s, ui, true);
    return true;
  }
  return false;
}
export function download(state) {
  const href = URL.createObjectURL(
    new Blob([JSON.stringify(state)], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = !state.frontier ? "rome-story-"+(state.chapter+1)+"-day-"+state.day+".json" :
    "rome-frontier-" +
    state.frontier.seed +
    "-" +
    state.frontier.serial +
    ".json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 3000);
}
function menu(s, ui) {
  const { storage, readSave, validate, btn, modal } = ui;
  const saved = readFrontier(storage, validate);
  const story = readSave(storage).state;
  const f = saved.state?.frontier;
  const desc = f
    ? f.war.sector.region +
      " · War " +
      f.serial +
      (saved.backup ? " · Backup" : "")
    : "";
  const inherit = !s.frontier && s.phase === "victory";
  modal(
    "Beyond the frontier",
    "<p>New provinces, rival powers and returning veterans. This expedition uses a separate save. Your Roman campaign stays intact.</p>" +
      (f
        ? btn(
            "border-resume",
            (f.retired ? "View retired expedition" : "Resume frontier") +
              "<small>" +
              desc +
              "</small>",
            "primary",
          )
        : "") +
      (inherit
        ? btn("border-inherit", "Ride with your veterans", "primary")
        : "") +
      btn("border-create", "New expedition", !f && !inherit ? "primary" : "") +
      (s.frontier && story
        ? btn("border-story", "Continue Roman campaign")
        : "") +
      (s.frontier || f
        ? btn("border-export", "Export expedition", "link")
        : "") +
      btn("border-import", "Restore expedition file", "link") +
      btn("back", "Return", "link"),
    true,
    "frontier",
  );
}
export function offerFile(ui, story=false) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 16 * 1024 * 1024)
        throw Error("Expedition file too large");
      const text=await file.text();
      if(story){
        const state=ui.validate(JSON.parse(text));
        if(state.frontier||JSON.stringify(state).includes("<"))throw Error("Incompatible campaign");
        ui.modal("Restore campaign?",
          "<p>This replaces your story checkpoint with chapter "+(state.chapter+1)+", day "+state.day+". Your Frontier slot is separate.</p>"+
          '<button id="restore-story" class="primary">Restore</button>'+ui.btn("back","Cancel"));
        document.getElementById("restore-story").onclick=()=>ui.act({type:"frontier-story",state,imported:true});
        return;
      }
      const state = decode(text, ui.validate);
      ui.modal(
        "Restore expedition?",
        "<p>This replaces the active frontier only. " +
          state.frontier.war.sector.region +
          " · War " +
          state.frontier.serial +
          "</p>" +
          '<button id="restore-expedition" class="primary">Restore</button>' +
          ui.btn("back", "Cancel"),
      );
      document.getElementById("restore-expedition").onclick = () =>
        ui.act({ type: "frontier-resume", state });
    } catch {
      ui.modal(
        "Could not restore",
        "<p>Select a valid exported "+(story?"story":"frontier")+" file. Your current save is unchanged.</p>" +
          ui.btn("back", "Return"),
      );
    }
  };
  input.click();
}
export function action(id, s, ui) {
  const { modal, btn, act, storage, validate, readSave } = ui;
  const f = s.frontier;
  if (f && ["journal", "objective", "records"].includes(id)) {
    brief(s, ui);
    return true;
  }
  if (f && id === "intel") {
    const map = frontierMap(s),
      v = map.sites[s.target];
    modal(
      v.name,
      (ui.scoutReport || "") + (ui.mission?.()??"") + "<p>" +
        benefits[v.kind] +
        " · " +
        mission(s.chapter, v.i)[0] +
        "</p>" +
        provinceButton(s, map) +
        siegePanel(s, btn) +
        btn("objective", "View frontier orders") +
        btn("back", "Return to command", "primary"),
    );
    return true;
  }
  if (f && id === "plans") {
    const c = council(s);
    modal(
      "War council",
      "<p>" +
        local(s, c.question) +
        "</p>" +
        c.choices
          .map((option, i) =>
            btn(
              "council-" + i,
              local(s, option.name) +
                "<small>" +
                local(s, option.effect) +
                "</small>",
              c.index === i ? "primary" : "",
              !c.available,
            ),
          )
          .join("") +
        (c.available && c.active
          ? btn("council-reset", "Revoke order", "link")
          : "") +
        btn("back", "Return", "link"),
    );
    return true;
  }
  if (!id?.startsWith("border-")) return false;
  const op = id.slice(7);
  const resume = (state) => {
    if (state) act({ type: "frontier-resume", state });
  };
  if (op === "menu") {
    menu(s, ui);
    return true;
  }
  if (op === "export") {
    const state = f ? s : readFrontier(storage, validate).state;
    if (state) download(state);
    return true;
  }
  if (unsaved && f && !["ready", "store"].includes(op)) {
    modal(
      "Storage is full",
      "<p>Your latest frontier has not been saved. Export it and free storage before continuing.</p>" +
        btn("border-export", "Export expedition") +
        btn("border-store", "Retry save", "primary") +
        btn("back", "Return"),
    );
    return true;
  }
  if (op === "store") {
    save(storage, s, validate);
    if (unsaved) ui.note("Still unable to save");
    else menu(s, ui);
  } else if (op === "resume") resume(readFrontier(storage, validate).state);
  else if (op === "story") {
    const story = readSave(storage).state;
    if (story) act({ type: "frontier-story", state: story });
  } else if (op === "import") offerFile(ui);
  else if (op === "end")
    modal(
      "Retire this command?",
      "<p>This chronicle will close. Export it first if you wish to resume it later.</p>" +
        btn("border-export", "Export expedition") +
        btn("border-retire", "Retire", "primary") +
        btn("back", "Cancel"),
    );
  else if (op === "create" || op === "inherit") {
    const inherit = op === "inherit";
    modal(
      inherit ? "March from Rome?" : "Start an expedition?",
      "<p>" +
        (inherit
          ? "Four veteran formations may march beyond Rome. "
          : "The first crossing opens at a damaged bridge. ") +
        "Any prior frontier slot will be replaced. Your story is unchanged.</p>" +
        btn(
          inherit ? "border-fork" : "border-new",
          "Cross the border",
          "primary",
        ) +
        btn("back", "Cancel"),
    );
  } else if (op === "fork" || op === "new") {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    act({ type: "frontier-new", seed, inherit: op === "fork" });
  } else if (Object.hasOwn(neighbors, op))
    act({ type: "frontier-cross", direction: op });
  else if (["pact", "works", "ready", "retire"].includes(op))
    act({ type: "frontier-" + op });
  return true;
}
