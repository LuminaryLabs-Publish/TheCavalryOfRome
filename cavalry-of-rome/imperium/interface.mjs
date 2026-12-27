// Original command insignia. All labels and hit areas stay in accessible HTML.
const paths = {
  line: "M2 6h4v4H2zM10 6h4v4h-4zM18 6h4v4h-4zM2 14h4v4H2zM10 14h4v4h-4zM18 14h4v4h-4z",
  wedge:
    "M10 3h4v4h-4zM6 10h4v4H6zM14 10h4v4h-4zM2 17h4v4H2zM18 17h4v4h-4zM10 17h4v4h-4z",
  screen:
    "M2 4h3v3H2zM10 4h3v3h-3zM19 4h3v3h-3zM6 12h4v4H6zM14 12h4v4h-4zM3 20h18",
  council: "M2 9l10-6 10 6H2M5 12v6m5-6v6m4-6v6m5-6v6M3 19h18M1 22h22",
  rally: "M5 22V3m0 2q4-4 8-1t8 0v10q-4 2-8 0t-8 1m7-9v5M9.5 8.5h5",
  surge: "M14 2L4 14h7l-2 8 11-12h-7z",
  delegate: "M6 16Q4 3 14 3h7l-2 6-6 1 4 1q-3 5-11 5L2 22m5-7 8-9",
  footprints:
    "M6 13C1 3 12-3 10 9l-1 4H6zm0 3h3v2H6zm9-1c-3-10 5-13 5-5l-1 6-4-1zm0 3 4 1-1 2h-3z",
  package: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5v5",
  swords: "M2 2l5 2 12 15m-5-1 4-4m0 4 3 3M22 2l-5 2-3 4m-5 6-7 7m4-7 4 4",
  binoculars:
    "M2 12Q12-3 22 12 12 27 2 12M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0M12 5V2m-7 5L3 5m16 2 2-2",
  route: "M3 22l6-16m12 16L15 6M2 6h20M4 3h16M12 9v2m0 4v5",
  "shield-plus": "M12 2 3 5v6q0 6 9 11 9-5 9-11V5zM8 11h8m-4-4v8",
  drum: "M3 9q9-5 18 0v9q-9 5-18 0zM3 9q9 5 18 0M4 10l4 9 4-7 4 7 4-9M8 6l8-5m0 5L8 1",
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
