// The menu is independent of the graphics provider and the campaign factory
// graph. Never create an army or replace a save until the normal handler runs.
import { emblem, titleArt } from "./interface.mjs";
import { theaters } from "./war.mjs";
import { warmSurvey } from "./survey-loader.mjs";
import { createSound } from "./sound.mjs";
const $ = (id) => document.getElementById(id);
const title = $("title"),
  sheet = $("sheet"),
  boot = $("boot");
export const settings = {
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
export let storage;
try {
  storage = localStorage;
  Object.assign(settings, JSON.parse(storage.getItem("rome.options")));
} catch {}
export const sound = createSound(settings);
export const btn = (id, label, cls = "", blocked = false, title = "") =>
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

export function openSheet(
  name,
  content,
  closable = true,
  kind = "",
  region = "Rome",
) {
  const row = (a, c) => '<div class="row">' + a + c + "</div>";
  sheet.dataset.kind = kind;
  sheet.dataset.closable = String(closable);
  sheet.innerHTML =
    row(
      "<small>SPQR &nbsp; · &nbsp; " + region + "</small>",
      closable ? btn("close", "Close " + emblem("close"), "link") : "",
    ) +
    '<h2 id="sheet-title">' +
    name +
    "</h2>" +
    content;
  if (!sheet.open) sheet.showModal();
  sheet.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  sheet.scrollTop = 0;
}
export function difficulty(hasSave, modal = openSheet) {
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
export function showMenu(show, hasSave, s, map) {
  document.body.classList.toggle("at-title", show);
  document.querySelector("main").inert = show;
  title.hidden = !show;
  if (!show) title.replaceChildren();
  else if (!$("entry")) title.innerHTML = titleArt();
  if (show) {
    const entry = $("entry");
    const saved = entry.querySelector(".save");
    const label = s
      ? map.region +
        " · Day " +
        s.day +
        " · " +
        (s.difficulty === "normal" ? "Standard" : "Veteran")
      : "Checking save…";
    // Do not detach a focused or pressed button while the engine takes over.
    if (entry.querySelector('[data-ui="begin"]') && !!saved === hasSave) {
      if (saved) saved.textContent = label;
      return;
    }
    const focused =
      entry.contains(document.activeElement) &&
      document.activeElement.dataset.ui;
    const html =
      (hasSave
        ? btn("continue", "Continue" + emblem("arrow"), "start") +
          '<span class="save"></span>'
        : "") +
      btn(
        "begin",
        "New campaign" + (hasSave ? "" : emblem("arrow")),
        hasSave ? "" : "start",
      ) +
      btn("border-menu", "Endless frontier") +
      btn("settings", "Settings") +
      btn("credits", "Credits");
    entry.innerHTML = html;
    if (hasSave) entry.querySelector(".save").textContent = label;
    if (focused)
      (
        entry.querySelector('[data-ui="' + focused + '"]') ||
        entry.querySelector("button")
      ).focus({ preventScroll: true });
  }
}

// Only a hint for the initial button. The campaign validates both slots
// before Continue becomes eligible to run. No untrusted save text enters HTML.
let hint = false;
try {
  hint = !!(storage?.getItem("rome.1") || storage?.getItem("rome.backup"));
} catch {}
let pending, dispatch;
function cancel() {
  pending = null;
  title.inert = false;
  title.removeAttribute("aria-busy");
  boot.hidden = true;
}
function handleClick(event) {
  const id = event.target.closest("[data-ui]")?.dataset.ui;
  if (!id) return;
  if (dispatch) return dispatch(id);
  if (pending) return;
  sound.unlock();
  if (id === "begin") {
    sound.play("click");
    return difficulty(hint);
  }
  if (id === "close") return sheet.close();
  // Keep a single intent even on a slow connection or a double tap.
  pending = id;
  sheet.close();
  title.inert = true;
  title.setAttribute("aria-busy", "true");
  boot.querySelector("small").textContent = "Opening…";
  boot.hidden = false;
}
export function handOverMenu(action, hasSave) {
  const id = pending;
  dispatch = action;
  cancel();
  if (id === "continue" && !hasSave) {
    openSheet(
      "Save unavailable",
      "<p>No valid checkpoint was found. You can restore a story file in Settings.</p>",
    );
  } else if (id) action(id);
}
export function startupError(err) {
  console.error(err);
  pending = null;
  sheet.close();
  title.inert = true;
  boot.hidden = false;
  boot.querySelector("small").textContent = "The game could not load.";
  const retry = document.createElement("button");
  retry.textContent = "Retry";
  retry.onclick = () => location.reload();
  boot.append(retry);
}
document.body.classList.toggle("still", !settings.motion);
showMenu(true, hint);
document.addEventListener("click", handleClick);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pending && !dispatch) cancel();
});
boot.hidden = true;
performance.mark("rome-menu");
requestAnimationFrame(warmSurvey);

// Fetch the independent Nexus files while the module graph loads.
const factories = Promise.all(
  [
    "theater",
    "field",
    "atelier",
    "scenery",
    "effects",
    "landscape",
    "settlement",
    "maneuver",
    "siege",
    "routes",
    "aftermath",
    "frontier",
    "roam",
    "range",
    "valley",
    "eagles",
  ].map(async (name) => {
    const res = await fetch(new URL(name + ".nexus", import.meta.url));
    if (!res.ok) throw Error("Missing " + name + " factory");
    return [name, await res.json()];
  }),
).then(Object.fromEntries);
factories.catch(() => {}); // boot observes the original rejection even if it arrives early
export const readFactories = () => factories;
