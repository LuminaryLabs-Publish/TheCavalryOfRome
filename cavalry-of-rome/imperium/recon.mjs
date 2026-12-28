// An intelligence map shows only terrain. Do not reveal a defender's hand or its hidden orders.
export function fieldSurvey(land) {
  if (!land?.routes) return "";
  const {
    spans,
    ranks: [left, mid, right],
  } = land.routes;
  const flank =
    Math.abs(left - right) < 0.13
      ? "The flanks are level."
      : left > right
        ? "High ground on the left."
        : "High ground on the right.";
  const tip = spans
    ? "Hold a crossing before your cavalry commits."
    : mid < Math.min(left, right)
      ? "The road runs below the ridges. Screen the crest before advancing."
      : "Check the slope before committing a charge. Woodland breaks a clear run.";
  const colors = [
    "#898d60",
    "#a7ad78",
    "#c8c182",
    "#ceb27b",
    "#a07f55",
    "#715540",
  ];
  const hs = land.cells.map((c) => c.h),
    min = Math.min(...hs),
    max = Math.max(...hs);
  const tiles = land.cells
    .map((c) => {
      const col = colors[Math.round(((c.h - min) * 5) / (max - min || 1))];
      const ink =
        c.type === "river" ? "#326978" : c.type === "bridge" ? "#92c3c1" : col;
      const mark =
        { rock: "▲", wood: "♠", farm: "⌂", road: "•", bridge: "═" }[c.type] ??
        "";
      return (
        '<g transform="translate(' +
        (c.x * 10).toFixed(2) +
        " " +
        (c.z * 10).toFixed(2) +
        ')"><path d="M0 -9.7 8.4 -4.85 8.4 4.85 0 9.7 -8.4 4.85 -8.4 -4.85Z" fill="' +
        ink +
        '"/><text y="3.1" fill="' +
        (c.type === "wood" ? "#183d2b" : "#342719") +
        '">' +
        mark +
        "</text></g>"
      );
    })
    .join("");
  const road = land.road.length
    ? land.road
    : land.cells
        .filter((c) => c.type === "road" || (c.type === "bridge" && c.q === 0))
        .sort((a, b) => b.r - a.r)
        .map((c) => [c.x, c.z]);
  return (
    '<aside class="scouting"><svg viewBox="-82 -74 164 148" role="img" aria-label="Field survey. ' +
    flank +
    " " +
    spans +
    ' crossings." text-anchor="middle" font-size="9" font-family="serif">' +
    tiles +
    '<polyline stroke="#ffe4a1" stroke-width="2.6" fill="none" stroke-linejoin="round" points="' +
    road
      .map(([x, z]) => (10 * x).toFixed(2) + "," + (10 * z).toFixed(2))
      .join(" ") +
    '"/></svg>' +
    "<div><strong>Scouts report</strong><p>" +
    flank +
    " " +
    (spans ? spans + " crossings. " : "") +
    tip +
    "</p><small>Gold road · ♠ Woods · ▲ Rock</small></div></aside>"
  );
}
