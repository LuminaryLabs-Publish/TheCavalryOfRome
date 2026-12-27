// Original command insignia. All labels and hit areas stay in accessible HTML.
const paths = {
  banner: "M5 22V3h13l-2 4 2 4H5m4-7v6",
  camp: "M3 20L14 3M21 20L10 3M2 20h20M9 20l3-6 3 6",
  cohort: "M2 5h20M5 5v4a7 7 0 0014 0V5M7 18h10M12 16v5M7 21h10",
  next: "M5 5l7 7-7 7M12 5l7 7-7 7",
  focus: "M2 12h5m10 0h5M12 2v5m0 10v5M4 12a8 8 0 1016 0 8 8 0 10-16 0",
  journal:
    "M3 3h7l2 2 2-2h7v16h-7l-2 2-2-2H3zm9 2v15M6 8h3m-3 4h3m6-4h3m-3 4h3",
  horse: "M6 21l3-8-4 2-2-4 6-6V2l4 2q9 2 8 17H9l5-8M8 8h1",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  close: "M5 5l14 14M19 5 5 19",
  sword: "M4 20l5-5m-4-4 8 8m-6-6L17 3l4-1-1 5-10 10",
};
export const emblem = (key) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[key] +
  '"/></svg>';
export const seal = '<img class="seal" alt="" src="./imperium/crest.svg">';
export const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const smallBanner = (number) =>
  '<span class="pennant" aria-hidden="true"><i>' + number + "</i></span>";
export function triumph(s, roman) {
  const banners = roman
    .map((n, i) => '<span style="--i:' + i + '">' + smallBanner(n) + "</span>")
    .join("");
  return (
    '<div class="arch" aria-hidden="true">' +
    banners +
    '</div><div class="honours">' +
    s.roster
      .map(
        (v) =>
          "<span>" +
          { heavy: "Cavalry", medium: "Legion", light: "Skirmishers" }[v.type] +
          " · " +
          v.wins +
          "</span>",
      )
      .join("") +
    "</div>"
  );
}
export function titleArt() {
  return '<div class="vexillum"><div class="drape"></div><div class="banner-copy"><img class="aquila" src="./imperium/crest.svg" alt=""><div class="over">The Cavalry</div><h1><i>of</i> Rome</h1><div class="flourish"><b>✦</b></div><div id="entry"></div></div></div><small class="studio">Luminary Labs</small>';
}
